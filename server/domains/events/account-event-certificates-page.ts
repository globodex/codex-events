import { and, asc, desc, eq, isNull } from 'drizzle-orm'

import { assertEventAdminAccess } from '#server/auth/authorization'
import { eventRoleAssignments, userApplications, users } from '#server/database/schema'
import type { AccountEventCertificatesPage } from '#shared/domains/events/account-event-certificates-page'
import { accountEventCertificatesPageSchema } from '#shared/domains/events/account-event-certificates-page'
import { defineAccountEventPageRoute } from './account-event-page-contract'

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
    const applications = await context.database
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
        user: {
          displayName: users.displayName,
          email: users.email,
          lumaEmail: users.lumaEmail,
          profileIconRevision: users.profileIconRevision
        }
      })
      .from(userApplications)
      .innerJoin(users, eq(users.id, userApplications.userId))
      // Finds a staff designation of the participant for this event. The condition below leaves
      // these people out: event staff get no certificate.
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

    return { applications }
  }
})
