import { and, eq, isNull, or } from 'drizzle-orm'
import { z } from 'zod'

import type { AppDatabase } from '#server/database/client'
import {
  eventRoleAssignments,
  eventTracks,
  submissions,
  teamMembers,
  teams,
  userApplications,
  users
} from '#server/database/schema'
import {
  getPublicEventBySlugOrThrow,
  parseEventAgendaItems
} from '#server/domains/events'
import {
  getEventDisplayImageOptions,
  resolveVersionedEventDisplayBackgroundImageUrl
} from '#server/domains/platform/settings'
import { listPublishedEventChallenges } from '#server/domains/events/challenges'
import { getTeamCompetitionOutcome } from '#server/domains/outcomes'
import { ApiError } from '#server/http/api-error'
import { isApplicationEffectivelyCheckedIn } from '#shared/domains/applications/check-in'
import type { EventCertificate } from '#shared/domains/events/certificates'
import {
  buildEventCertificateId,
  eventCertificateEventTypes,
  eventCertificateRoles,
  formatEventCertificateDate,
  resolveEventCertificateDateIso
} from '#shared/domains/events/certificates'
import { formatPrizeAwardLabel } from '#shared/domains/events/prizes'

export const certificatePreviewQuerySchema = z.object({
  name: z.string().trim().min(1).max(80).default('Sara Novak'),
  type: z.enum(eventCertificateEventTypes).optional(),
  role: z.enum(eventCertificateRoles).default('participant'),
  rank: z.coerce.number().int().min(1).max(999).optional(),
  track: z.string().trim().min(1).max(120).optional(),
  project: z.string().trim().min(1).max(120).optional(),
  team: z.string().trim().min(1).max(80).optional(),
  prizes: z.string().trim().max(300).optional()
})

export type CertificatePreviewQuery = z.infer<typeof certificatePreviewQuerySchema>

export const certificateRouteParamsSchema = z.object({
  slug: z.string().trim().min(1),
  userId: z.string().trim().min(1)
})

function buildCertificateNotFoundError(slug: string, userId: string) {
  return new ApiError({
    statusCode: 404,
    code: 'certificate_not_found',
    message: 'No certificate is available for this person at this event.',
    details: { slug, userId }
  })
}

async function resolveParticipantTeamContext(database: AppDatabase, eventId: string, userId: string) {
  const rows = await database
    .select({
      teamId: teams.id,
      teamName: teams.name,
      projectName: submissions.projectName,
      trackName: eventTracks.name
    })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .innerJoin(submissions, eq(submissions.teamId, teams.id))
    .leftJoin(eventTracks, eq(eventTracks.id, submissions.trackId))
    .where(and(
      eq(teamMembers.userId, userId),
      isNull(teamMembers.leftAt),
      eq(teams.eventId, eventId),
      or(
        eq(submissions.status, 'submitted'),
        eq(submissions.status, 'locked')
      )
    ))
    .limit(1)

  return rows[0] ?? null
}

export async function getStaffCertificateAssignment(
  database: AppDatabase,
  event: { id: string, slug: string, state: string, hiddenAt: string | null },
  userId: string
) {
  if (event.state !== 'completed' || event.hiddenAt) throw buildCertificateNotFoundError(event.slug, userId)
  const [assignment] = await database
    .select({
      id: eventRoleAssignments.id,
      certificateHiddenAt: eventRoleAssignments.certificateHiddenAt,
      certificateRevokedAt: eventRoleAssignments.certificateRevokedAt
    })
    .from(eventRoleAssignments)
    .innerJoin(users, eq(users.id, eventRoleAssignments.userId))
    .where(and(
      eq(eventRoleAssignments.eventId, event.id),
      eq(eventRoleAssignments.userId, userId),
      eq(eventRoleAssignments.isStaff, true),
      isNull(users.deletedAt)
    ))

  if (!assignment) throw buildCertificateNotFoundError(event.slug, userId)
  return assignment
}

export function staffCertificateDetails(
  trackName: string | null,
  challengeId: string | null,
  published: { id: string, title: string }[]
) {
  const challenge = challengeId && published.find(item => item.id === challengeId)
  const name = challenge ? challenge.title : trackName
  return { role: name ? 'mentor' as const : 'staff' as const, trackName: name }
}

export async function getEventCertificateOrThrow(
  database: AppDatabase,
  slug: string,
  userId: string
): Promise<EventCertificate> {
  const event = await getPublicEventBySlugOrThrow(database, slug)

  const [recipient] = await database
    .select({
      firstName: users.firstName,
      familyName: users.familyName,
      displayName: users.displayName,
      staff: {
        id: eventRoleAssignments.id,
        staffChallengeId: eventRoleAssignments.staffChallengeId,
        certificateHiddenAt: eventRoleAssignments.certificateHiddenAt,
        certificateRevokedAt: eventRoleAssignments.certificateRevokedAt
      },
      trackName: eventTracks.name,
      application: {
        id: userApplications.id,
        checkedInAt: userApplications.checkedInAt,
        checkInOverrideStatus: userApplications.checkInOverrideStatus,
        certificateHiddenAt: userApplications.certificateHiddenAt,
        certificateRevokedAt: userApplications.certificateRevokedAt
      }
    })
    .from(users)
    .leftJoin(eventRoleAssignments, and(
      eq(eventRoleAssignments.userId, users.id),
      eq(eventRoleAssignments.eventId, event.id),
      eq(eventRoleAssignments.isStaff, true)
    ))
    .leftJoin(eventTracks, and(eq(eventTracks.id, eventRoleAssignments.staffTrackId), eq(eventTracks.eventId, event.id)))
    .leftJoin(userApplications, and(
      eq(userApplications.userId, users.id),
      eq(userApplications.eventId, event.id),
      eq(userApplications.status, 'approved')
    ))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1)

  if (!recipient) throw buildCertificateNotFoundError(slug, userId)

  // Each event and person has one public link. Staff never inherit a team's results.
  const { staff, application } = recipient
  const record = staff ?? application
  const eligible = staff ? event.state === 'completed' : application && isApplicationEffectivelyCheckedIn(application)
  if (!record || !eligible || record.certificateHiddenAt || record.certificateRevokedAt) {
    throw buildCertificateNotFoundError(slug, userId)
  }

  const [teamContext, imageOptions] = await Promise.all([
    !staff && event.eventType === 'hackathon'
      ? resolveParticipantTeamContext(database, event.id, userId)
      : Promise.resolve(null),
    getEventDisplayImageOptions(database)
  ])

  const showCompetitionOutcome = event.eventType === 'hackathon' && event.state === 'completed'
  const outcome = showCompetitionOutcome && teamContext
    ? await getTeamCompetitionOutcome(database, event.id, teamContext.teamId)
    : null

  const eventDateIso = resolveEventCertificateDateIso(
    parseEventAgendaItems(event.agendaItemsJson),
    event.submissionOpensAt ?? event.registrationClosesAt
  )
  const participantName = `${recipient.firstName} ${recipient.familyName}`.trim() || recipient.displayName
  const assignment = staff && staffCertificateDetails(recipient.trackName, staff.staffChallengeId, listPublishedEventChallenges(event))

  return {
    role: assignment ? assignment.role : 'participant',
    participantName,
    eventName: event.name,
    eventSlug: event.slug,
    eventType: event.eventType,
    eventDateIso,
    eventDateLabel: formatEventCertificateDate(eventDateIso),
    city: event.city,
    country: event.country,
    trackName: assignment ? assignment.trackName : teamContext?.trackName ?? null,
    teamName: showCompetitionOutcome ? teamContext?.teamName ?? null : null,
    projectName: showCompetitionOutcome ? teamContext?.projectName ?? null : null,
    placement: outcome?.finalRank ?? null,
    prizes: outcome?.prizes.map(formatPrizeAwardLabel) ?? [],
    certificateId: buildEventCertificateId({
      eventType: event.eventType,
      city: event.city,
      eventDateIso,
      participantName,
      recordId: record.id
    }),
    backgroundImageUrl: resolveVersionedEventDisplayBackgroundImageUrl(event, imageOptions)
  }
}

export async function getEventCertificatePreview(
  database: AppDatabase,
  slug: string,
  query: CertificatePreviewQuery
): Promise<EventCertificate> {
  const event = await getPublicEventBySlugOrThrow(database, slug)
  const imageOptions = await getEventDisplayImageOptions(database)
  const eventType = query.type ?? event.eventType
  const eventDateIso = resolveEventCertificateDateIso(
    parseEventAgendaItems(event.agendaItemsJson),
    event.submissionOpensAt ?? event.registrationClosesAt
  )

  const participant = query.role === 'participant'
  const trackName = {
    participant: query.track ?? null,
    staff: null,
    mentor: query.track ?? 'Agents & Automation'
  }[query.role]
  return {
    role: query.role,
    participantName: query.name,
    eventName: event.name,
    eventSlug: event.slug,
    eventType,
    eventDateIso,
    eventDateLabel: formatEventCertificateDate(eventDateIso),
    city: event.city,
    country: event.country,
    trackName,
    teamName: participant ? query.team ?? null : null,
    projectName: participant ? query.project ?? null : null,
    placement: participant ? query.rank ?? null : null,
    prizes: participant && query.prizes ? query.prizes.split(',').map(prize => prize.trim()).filter(Boolean) : [],
    certificateId: buildEventCertificateId({
      eventType,
      city: event.city,
      eventDateIso,
      participantName: query.name,
      recordId: 'preview'
    }),
    backgroundImageUrl: resolveVersionedEventDisplayBackgroundImageUrl(event, imageOptions)
  }
}
