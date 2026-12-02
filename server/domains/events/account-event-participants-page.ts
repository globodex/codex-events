import { and, asc, count, desc, eq, isNull, sql } from 'drizzle-orm'

import { assertEventParticipantVisibilityAccess } from '#server/auth/authorization'
import { listAdminApplicationWithdrawalAvailabilityByApplicationId } from '#server/domains/applications'
import { effectivelyCheckedInCondition } from '#server/domains/applications/check-in'
import { parseRegistrationAnswersJson } from '#shared/domains/applications/registration-answers'
import { participantSearchTextMatches } from '#shared/domains/applications/participant-search'
import { participantListStep } from '#shared/domains/events/account-event-page-registry'
import type { AccountEventParticipantsPage } from '#shared/domains/events/account-event-participants-page'
import { accountEventParticipantsPageSchema } from '#shared/domains/events/account-event-participants-page'
import type { AppDatabase } from '#server/database/client'
import { eventRoleAssignments, userApplicationStatuses, userApplications, users } from '#server/database/schema'
import { listEventTracks } from '#server/domains/events'
import { listPublishedEventChallenges } from '#server/domains/events/challenges'
import { defineAccountEventPageRoute } from './account-event-page-contract'

// A search answers with at most this many of the newest matches, whatever the list asked for.
const searchResultLimit = participantListStep

/** Join condition that finds the event staff role of the registered user, when there is one. */
function eventStaffRoleOfApplicant(eventId: string) {
  return and(
    eq(eventRoleAssignments.eventId, eventId),
    eq(eventRoleAssignments.userId, userApplications.userId),
    eq(eventRoleAssignments.isStaff, true)
  )
}

/**
 * Keeps the registrations the participant list is about: those of this event, without the
 * registrations of event staff and of deleted accounts. The query must join `users` and, with
 * `eventStaffRoleOfApplicant`, `eventRoleAssignments`.
 */
function isParticipantRegistration(eventId: string) {
  return and(
    eq(userApplications.eventId, eventId),
    isNull(users.deletedAt),
    isNull(eventRoleAssignments.id)
  )
}

// Newest registration first. The two further columns keep the order certain for equal times.
const newestRegistrationFirst = [
  desc(userApplications.submittedAt),
  asc(userApplications.createdAt),
  asc(userApplications.id)
]

/**
 * Counts for the whole event, whatever the list shows or searches. Registrations of event staff
 * are left out, as in the list.
 */
export async function getParticipantApplicationCounts(
  database: AppDatabase,
  eventId: string
) {
  const rows = await database
    .select({
      status: userApplications.status,
      total: count(),
      // `count` skips a row when the case gives no value, so this counts the checked-in rows only.
      checkedIn: count(sql`case when ${effectivelyCheckedInCondition()} then 1 end`)
    })
    .from(userApplications)
    .innerJoin(users, eq(users.id, userApplications.userId))
    .leftJoin(eventRoleAssignments, eventStaffRoleOfApplicant(eventId))
    .where(isParticipantRegistration(eventId))
    .groupBy(userApplications.status)

  return {
    statusCounts: Object.fromEntries(
      userApplicationStatuses.map(status => [
        status,
        rows.find(row => row.status === status)?.total ?? 0
      ])
    ) as AccountEventParticipantsPage['statusCounts'],
    // The Checked in card is about confirmed participants, so only approved registrations count.
    checkedInCount: rows.find(row => row.status === 'approved')?.checkedIn ?? 0
  }
}

/**
 * How many confirmed participants chose each published open track and challenge, and how many
 * did not choose one of them. Registrations of event staff are left out, as in the list.
 */
async function getChallengeChoiceCounts(
  database: AppDatabase,
  event: { id: string, challengesJson: string }
): Promise<AccountEventParticipantsPage['challengeChoices']> {
  const rows = await database
    .select({ challengeId: userApplications.selectedChallengeId, total: count() })
    .from(userApplications)
    .innerJoin(users, eq(users.id, userApplications.userId))
    .leftJoin(eventRoleAssignments, eventStaffRoleOfApplicant(event.id))
    .where(and(isParticipantRegistration(event.id), eq(userApplications.status, 'approved')))
    .groupBy(userApplications.selectedChallengeId)
  const totalByChallengeId = new Map(rows.map(row => [row.challengeId, row.total]))
  const entries = listPublishedEventChallenges(event).map(challenge => ({
    id: challenge.id,
    title: challenge.title,
    isOpenTrack: challenge.isOpenTrack ?? false,
    count: totalByChallengeId.get(challenge.id) ?? 0
  }))
  const approvedTotal = rows.reduce((total, row) => total + row.total, 0)
  const chosenTotal = entries.reduce((total, entry) => total + entry.count, 0)

  return { entries, withoutChoice: approvedTotal - chosenTotal }
}

/** Reads only the fields needed for aggregate reporting, not participant identities. */
export function listApprovedParticipantReportingFields(database: AppDatabase, eventId: string) {
  return database
    .select({
      answersJson: userApplications.registrationAnswersJson,
      aiKnowledge: sql<string | null>`json_extract(${userApplications.registrationDetailsJson}, '$.aiKnowledgeLevel')`,
      challengeId: userApplications.selectedChallengeId,
      trackId: userApplications.selectedTrackId,
      checkedIn: sql<boolean>`case when ${effectivelyCheckedInCondition()} then 1 else 0 end`.mapWith(Boolean)
    })
    .from(userApplications)
    .innerJoin(users, eq(users.id, userApplications.userId))
    .leftJoin(eventRoleAssignments, eventStaffRoleOfApplicant(eventId))
    .where(and(isParticipantRegistration(eventId), eq(userApplications.status, 'approved')))
}

const participantApplicationProjection = {
  id: userApplications.id,
  eventId: userApplications.eventId,
  userId: userApplications.userId,
  status: userApplications.status,
  preApprovalStatus: userApplications.preApprovalStatus,
  lumaSyncStatus: userApplications.lumaSyncStatus,
  submittedAt: userApplications.submittedAt,
  withdrawnAt: userApplications.withdrawnAt,
  checkedInAt: userApplications.checkedInAt,
  checkInSource: userApplications.checkInSource,
  checkInOverrideStatus: userApplications.checkInOverrideStatus,
  checkInOverrideAt: userApplications.checkInOverrideAt,
  certificateHiddenAt: userApplications.certificateHiddenAt,
  certificateRevokedAt: userApplications.certificateRevokedAt,
  certificateEmailQueuedAt: userApplications.certificateEmailQueuedAt,
  certificateEmailQueuedByUserId: userApplications.certificateEmailQueuedByUserId,
  certificateEmailSentAt: userApplications.certificateEmailSentAt,
  selectedTrackId: userApplications.selectedTrackId,
  selectedChallengeId: userApplications.selectedChallengeId,
  reviewedAt: userApplications.reviewedAt,
  reviewedByUserId: userApplications.reviewedByUserId,
  applicationTermsDocumentId: userApplications.applicationTermsDocumentId,
  applicationTermsAcceptedAt: userApplications.applicationTermsAcceptedAt,
  registrationDetailsJson: userApplications.registrationDetailsJson,
  createdAt: userApplications.createdAt,
  updatedAt: userApplications.updatedAt
}

const participantUserProjection = {
  id: users.id,
  email: users.email,
  displayName: users.displayName,
  xProfileUrl: users.xProfileUrl,
  linkedinProfileUrl: users.linkedinProfileUrl,
  githubProfileUrl: users.githubProfileUrl,
  chatgptEmail: users.chatgptEmail,
  openaiOrgId: users.openaiOrgId,
  lumaEmail: users.lumaEmail,
  lumaUsername: users.lumaUsername,
  profileIconUpdatedAt: users.profileIconUpdatedAt,
  profileIconRevision: sql<number | null>`case when ${users.profileIconObjectKey} is not null then ${users.profileIconRevision} else null end`
}

/**
 * Finds the registrations that match the search text: the ids of the newest ones, at most
 * `searchResultLimit`.
 *
 * The name, emails and user id of every registration of the event are read and compared here,
 * with the rule the browser uses for its loaded rows. SQLite cannot do this comparison: it keeps
 * accents, and it ignores letter case for A to Z only.
 */
async function findParticipantApplicationIds(
  database: AppDatabase,
  eventId: string,
  searchText: string
) {
  const registrations = await database
    .select({
      applicationId: userApplications.id,
      userId: users.id,
      displayName: users.displayName,
      email: users.email,
      lumaEmail: users.lumaEmail
    })
    .from(userApplications)
    .innerJoin(users, eq(users.id, userApplications.userId))
    .leftJoin(eventRoleAssignments, eventStaffRoleOfApplicant(eventId))
    .where(isParticipantRegistration(eventId))
    .orderBy(...newestRegistrationFirst)

  return registrations
    .filter(registration => participantSearchTextMatches(
      [registration.displayName, registration.email, registration.lumaEmail, registration.userId],
      searchText
    ))
    .slice(0, searchResultLimit)
    .map(registration => registration.applicationId)
}

async function listParticipantApplications(
  database: AppDatabase,
  eventId: string,
  list: { rowLimit: number, searchText?: string | null }
) {
  const applicationIds = list.searchText
    ? await findParticipantApplicationIds(database, eventId, list.searchText)
    : null
  const selectRows = database.select({
    application: participantApplicationProjection,
    user: participantUserProjection,
    registrationAnswersJson: userApplications.registrationAnswersJson
  })
  // Start with the short list of matches so SQLite looks up each full row by primary key.
  const registrations = applicationIds
    ? selectRows.from(sql`json_each(${JSON.stringify(applicationIds)}) as matches`).crossJoin(userApplications)
    : selectRows.from(userApplications)
  const rows = await registrations
    .innerJoin(users, eq(users.id, userApplications.userId))
    .leftJoin(eventRoleAssignments, eventStaffRoleOfApplicant(eventId))
    .where(and(
      isParticipantRegistration(eventId),
      applicationIds ? eq(userApplications.id, sql`matches.value`) : undefined
    ))
    .orderBy(...newestRegistrationFirst)
    .limit(list.rowLimit)

  const withdrawalByApplicationId = await listAdminApplicationWithdrawalAvailabilityByApplicationId(
    database,
    eventId,
    rows.map(row => row.application)
  )

  return rows.map(row => ({
    ...row.application,
    registrationAnswers: parseRegistrationAnswersJson(row.registrationAnswersJson),
    isEventStaff: false,
    user: row.user,
    // The map has an entry for every registration that was passed to it.
    adminWithdrawal: withdrawalByApplicationId.get(row.application.id)!
  }))
}

export const accountEventParticipantsPageRoute = defineAccountEventPageRoute({
  page: 'participants',
  schema: accountEventParticipantsPageSchema,
  authorize: async (context) => {
    assertEventParticipantVisibilityAccess(context.authorization)
  },
  load: async (context, query): Promise<AccountEventParticipantsPage> => {
    const rowLimit = query.participantRows ?? participantListStep
    const [applications, tracks, { statusCounts, checkedInCount }, challengeChoices] = await Promise.all([
      listParticipantApplications(context.database, context.event.id, {
        rowLimit,
        searchText: query.participantSearch
      }),
      listEventTracks(context.database, context.event.id),
      getParticipantApplicationCounts(context.database, context.event.id),
      getChallengeChoiceCounts(context.database, context.event)
    ])

    return {
      event: {
        state: context.event.state,
        applicationAiKnowledgeVisible: context.event.applicationAiKnowledgeVisible,
        participantsLimit: context.event.participantsLimit,
        autoApproveApplications: context.event.autoApproveApplications,
        tracks: tracks.map(track => ({
          id: track.id,
          name: track.name,
          shortDescription: track.shortDescription,
          displayOrder: track.displayOrder
        }))
      },
      applications,
      pagination: {
        page: 1,
        // The largest number of registrations that this answer can hold.
        pageSize: query.participantSearch ? searchResultLimit : rowLimit,
        // All registrations of the event, also when a search returned fewer rows.
        total: Object.values(statusCounts).reduce((total, count) => total + count, 0)
      },
      statusCounts,
      checkedInCount,
      challengeChoices
    }
  }
})
