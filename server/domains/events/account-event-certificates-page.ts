import { and, asc, desc, eq, isNull } from 'drizzle-orm'

import { assertEventAdminAccess } from '#server/auth/authorization'
import { eventRoleAssignments, eventTracks, userApplications, users } from '#server/database/schema'
import type { AccountEventCertificatesPage } from '#shared/domains/events/account-event-certificates-page'
import { accountEventCertificatesPageSchema } from '#shared/domains/events/account-event-certificates-page'
import { staffCertificateDetails } from './certificates'
import { listPublishedEventChallenges } from './challenges'
import { defineAccountEventPageRoute } from './account-event-page-contract'

const certificateUser = {
  displayName: users.displayName,
  email: users.email,
  lumaEmail: users.lumaEmail,
  profileIconRevision: users.profileIconRevision
}

export const accountEventCertificatesPageRoute = defineAccountEventPageRoute({
  page: 'certificates',
  schema: accountEventCertificatesPageSchema,
  authorize: async (context) => {
    assertEventAdminAccess(context.authorization)
  },
  /**
   * Every confirmed participant of the event in one read, newest registration first. A row holds
   * only what the Certificates tab shows, so a large event stays a small answer.
   */
  load: async (context): Promise<AccountEventCertificatesPage> => {
    const applications = context.database
      .select({
        id: userApplications.id,
        userId: userApplications.userId,
        checkedInAt: userApplications.checkedInAt,
        checkInSource: userApplications.checkInSource,
        checkInOverrideStatus: userApplications.checkInOverrideStatus,
        certificateHiddenAt: userApplications.certificateHiddenAt,
        certificateRevokedAt: userApplications.certificateRevokedAt,
        certificateEmailQueuedAt: userApplications.certificateEmailQueuedAt,
        certificateEmailSentAt: userApplications.certificateEmailSentAt,
        user: certificateUser
      })
      .from(userApplications)
      .innerJoin(users, eq(users.id, userApplications.userId))
      // A staff member with a registration only appears in the staff list.
      .leftJoin(eventRoleAssignments, and(
        eq(eventRoleAssignments.eventId, userApplications.eventId),
        eq(eventRoleAssignments.userId, userApplications.userId),
        eq(eventRoleAssignments.isStaff, true)
      ))
      .where(and(
        eq(userApplications.eventId, context.event.id),
        eq(userApplications.status, 'approved'),
        isNull(users.deletedAt),
        isNull(eventRoleAssignments.id)
      ))
      .orderBy(desc(userApplications.submittedAt), asc(userApplications.createdAt))

    const { event } = context
    if (event.state !== 'completed' || event.hiddenAt) {
      return { applications: await applications, staff: [] }
    }

    const assignments = context.database
      .select({
        id: eventRoleAssignments.id,
        userId: eventRoleAssignments.userId,
        trackName: eventTracks.name,
        staffChallengeId: eventRoleAssignments.staffChallengeId,
        certificateHiddenAt: eventRoleAssignments.certificateHiddenAt,
        certificateRevokedAt: eventRoleAssignments.certificateRevokedAt,
        certificateEmailQueuedAt: eventRoleAssignments.certificateEmailQueuedAt,
        certificateEmailSentAt: eventRoleAssignments.certificateEmailSentAt,
        user: certificateUser
      })
      .from(eventRoleAssignments)
      .innerJoin(users, eq(users.id, eventRoleAssignments.userId))
      .leftJoin(eventTracks, and(eq(eventTracks.id, eventRoleAssignments.staffTrackId), eq(eventTracks.eventId, event.id)))
      .where(and(eq(eventRoleAssignments.eventId, event.id), eq(eventRoleAssignments.isStaff, true), isNull(users.deletedAt)))
      .orderBy(asc(users.displayName))

    const [participants, staff] = await Promise.all([applications, assignments])
    const challenges = listPublishedEventChallenges(event)
    return {
      applications: participants,
      staff: staff.map(({ staffChallengeId, trackName, ...row }) => ({
        ...row,
        ...staffCertificateDetails(trackName, staffChallengeId, challenges)
      }))
    }
  }
})
