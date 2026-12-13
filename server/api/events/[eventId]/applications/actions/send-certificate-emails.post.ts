import type { H3Event } from 'h3'

import { getRequestURL } from 'h3'
import { and, asc, eq, exists, getTableColumns, isNull, notExists } from 'drizzle-orm'
import { z } from 'zod'

import { requirePlatformActor } from '#server/auth/actor'
import { writeAuditLog } from '#server/database/audit-log'
import {
  eventRoleAssignments,
  events,
  userApplications,
  users
} from '#server/database/schema'
import {
  requireEventAdminApplicationContext,
  serializeUserApplication
} from '#server/domains/applications'
import { effectivelyCheckedInCondition } from '#server/domains/applications/check-in'
import {
  assertEventNotHidden,
  routeIdParamsSchema
} from '#server/domains/events'
import {
  buildEventOutcomeEmailQueueMessage,
  enqueueEventOutcomeEmailMessage,
  settleCertificateEmail
} from '#server/domains/outcomes/email-queue'
import { defineApiHandler } from '#server/http/api-handler'
import { apiData } from '#server/http/api-response'
import { parseValidatedParams } from '#server/http/validation'
import { buildEventCertificatePath } from '#shared/domains/events/certificates'

const emailAddressSchema = z.string().trim().email()

type CertificateEmailFailure = {
  userId: string
  reason: string
} & ({ applicationId: string } | { assignmentId: string })

function resolveCertificateUrl(h3Event: H3Event, eventSlug: string, userId: string) {
  const runtimeConfig = useRuntimeConfig(h3Event) as { auth0?: { appBaseUrl?: string } }
  const configuredBaseUrl = runtimeConfig.auth0?.appBaseUrl?.trim()
  const fallbackBaseUrl = getRequestURL(h3Event).origin
  const certificatePath = buildEventCertificatePath(eventSlug, userId)

  try {
    return new URL(certificatePath, configuredBaseUrl || fallbackBaseUrl).toString()
  } catch {
    return new URL(certificatePath, fallbackBaseUrl).toString()
  }
}

export default defineApiHandler(async (h3Event) => {
  const actor = await requirePlatformActor(h3Event)
  const { eventId } = parseValidatedParams(h3Event, routeIdParamsSchema)
  const { database, event } = await requireEventAdminApplicationContext(h3Event, eventId)

  assertEventNotHidden(event)

  // Reuse the eligibility conditions when reserving each email. Concurrent sends
  // can only reserve an unclaimed certificate once.
  const available = (table: typeof userApplications | typeof eventRoleAssignments) => and(
    eq(table.eventId, eventId),
    isNull(table.certificateHiddenAt),
    isNull(table.certificateRevokedAt),
    isNull(table.certificateEmailQueuedAt),
    isNull(table.certificateEmailSentAt)
  )
  const participantEligible = and(
    available(userApplications),
    eq(userApplications.status, 'approved'),
    effectivelyCheckedInCondition(),
    notExists(database.select({ id: eventRoleAssignments.id }).from(eventRoleAssignments).where(and(
      eq(eventRoleAssignments.eventId, eventId),
      eq(eventRoleAssignments.userId, userApplications.userId),
      eq(eventRoleAssignments.isStaff, true)
    )))
  )
  const staffEligible = and(available(eventRoleAssignments), eq(eventRoleAssignments.isStaff, true))
  const participants = database
    .select({ application: getTableColumns(userApplications), user: getTableColumns(users) })
    .from(userApplications)
    .innerJoin(users, eq(users.id, userApplications.userId))
    .where(and(participantEligible, isNull(users.deletedAt)))
    .orderBy(asc(userApplications.createdAt))
  const staff = event.state === 'completed'
    ? database
        .select({
          assignmentId: eventRoleAssignments.id,
          user: { id: users.id, email: users.email, displayName: users.displayName }
        })
        .from(eventRoleAssignments)
        .innerJoin(users, eq(users.id, eventRoleAssignments.userId))
        .where(and(staffEligible, isNull(users.deletedAt)))
    : []
  const [participantRows, staffRows] = await Promise.all([participants, staff])
  const candidateRows = [...participantRows, ...staffRows]

  const failures: CertificateEmailFailure[] = []
  const applications: ReturnType<typeof serializeUserApplication>[] = []
  let enqueuedCount = 0
  let skippedInvalidEmailCount = 0
  let skippedAlreadyQueuedCount = 0

  for (const row of candidateRows) {
    const parsedEmail = emailAddressSchema.safeParse(row.user.email)

    if (!parsedEmail.success) {
      skippedInvalidEmailCount += 1
      continue
    }

    const queuedAt = new Date().toISOString()
    const reservation = { certificateEmailQueuedAt: queuedAt, certificateEmailQueuedByUserId: actor.platformUser.id }
    const activeAccount = exists(database.select({ id: users.id }).from(users).where(and(
      eq(users.id, row.user.id), isNull(users.deletedAt), eq(users.email, row.user.email)
    )))
    const [reserved] = 'assignmentId' in row
      ? await database.update(eventRoleAssignments)
          .set(reservation)
          .where(and(
            eq(eventRoleAssignments.id, row.assignmentId), staffEligible, activeAccount,
            exists(database.select({ id: events.id }).from(events).where(and(
              eq(events.id, eventId), eq(events.state, 'completed'), isNull(events.hiddenAt)
            )))
          ))
          .returning({ id: eventRoleAssignments.id })
      : await database.update(userApplications)
          .set({ ...reservation, updatedAt: queuedAt })
          .where(and(eq(userApplications.id, row.application.id), participantEligible, activeAccount))
          .returning({ id: userApplications.id })

    if (!reserved) {
      skippedAlreadyQueuedCount += 1
      continue
    }

    const source = 'assignmentId' in row
      ? { notificationType: 'staff_certificate' as const, assignmentId: row.assignmentId }
      : { notificationType: 'certificate' as const, applicationId: row.application.id }
    const email = {
      ...source,
      eventId,
      eventName: event.name,
      eventSlug: event.slug,
      recipientUserId: row.user.id,
      recipientEmail: parsedEmail.data,
      recipientDisplayName: row.user.displayName,
      certificateUrl: resolveCertificateUrl(h3Event, event.slug, row.user.id)
    }
    const result = await enqueueEventOutcomeEmailMessage(h3Event, buildEventOutcomeEmailQueueMessage(email))
    if (result.status !== 'enqueued') {
      await settleCertificateEmail(database, email, false)
      failures.push({ ...source, userId: row.user.id, reason: result.reason })
      continue
    }

    enqueuedCount += 1
    if ('application' in row) {
      applications.push(serializeUserApplication({ ...row.application, ...reservation, updatedAt: queuedAt }, {
        user: row.user,
        isEventStaff: false
      }))
    }
  }

  await writeAuditLog(database, {
    actorUserId: actor.platformUser.id,
    entityType: 'event',
    entityId: eventId,
    action: 'event.certificate_emails_enqueued',
    metadata: {
      eligibleCount: candidateRows.length,
      enqueuedCount,
      skippedAlreadyQueuedCount,
      skippedInvalidEmailCount,
      failedCount: failures.length
    }
  })

  return apiData({
    eligibleCount: candidateRows.length,
    enqueuedCount,
    skippedAlreadyQueuedCount,
    skippedInvalidEmailCount,
    failedCount: failures.length,
    applications,
    failures
  })
})
