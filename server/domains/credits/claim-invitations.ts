import type { H3Event } from 'h3'
import { and, eq, gt, isNull, lte, notExists } from 'drizzle-orm'

import type { AppDatabase } from '#server/database/client'
import { eventAttendeeEligibilities as attendees, eventCreditCodes, events } from '#server/database/schema'
import { resolveReviewQueueProducer, shouldRetryDeliveryFailure } from '#server/domains/applications/review-email-queue'
import { sendParticipantNotificationEmail, type ApplicationReviewEmailRuntimeConfigShape } from '#server/domains/applications/review-emails'
import { hashClaimInvitation, isSimplifiedClaimWindowOpen } from './simplified-claiming'

interface InvitationWorker {
  database: AppDatabase
  runtimeConfig: ApplicationReviewEmailRuntimeConfigShape & { applicationReviewEmails?: { queueBinding?: string } }
  cloudflareEnv?: Record<string, unknown>
}

async function enqueue(worker: InvitationWorker, eventId: string) {
  const { producer } = resolveReviewQueueProducer(worker.runtimeConfig, worker.cloudflareEnv)
  if (!producer) throw new Error('Missing invitation queue')
  await producer.send({ notificationType: 'simplified_claim_invitations', eventId }, { contentType: 'json' })
}

// Recover missed queue writes and expired delivery leases. Only the queue sends mail.
export async function recoverClaimInvitations(worker: InvitationWorker) {
  const now = new Date().toISOString()
  const pending = await worker.database.select({ eventId: attendees.eventId }).from(attendees)
    .innerJoin(events, eq(events.id, attendees.eventId))
    .where(and(lte(attendees.invitationDueAt, now), eq(events.state, 'registration_open'),
      eq(events.simplifiedClaimingEnabled, true), isNull(events.hiddenAt),
      lte(events.registrationOpensAt, now), gt(events.registrationClosesAt, now)))
    .groupBy(attendees.eventId).limit(50)
  for (const { eventId } of pending) await enqueue(worker, eventId)
}

export async function deliverClaimInvitations(worker: InvitationWorker, eventId: string) {
  const { database, runtimeConfig, cloudflareEnv } = worker
  const event = await database.query.events.findFirst({ where: eq(events.id, eventId) })
  if (!event || !isSimplifiedClaimWindowOpen(event)) return
  const url = new URL(`/events/${encodeURIComponent(event.slug)}/redeem`, runtimeConfig.auth0?.appBaseUrl)
  const due = and(eq(attendees.eventId, eventId), lte(attendees.invitationDueAt, new Date().toISOString()))
  const limit = 20
  const pending = await database.select({ id: attendees.id }).from(attendees)
    .where(due).limit(limit)
  const retryAt = new Date(Date.now() + 5 * 60_000).toISOString()
  for (const { id } of pending) {
    const token = crypto.randomUUID()
    const invitationHash = await hashClaimInvitation(token)
    const [guest] = await database.update(attendees).set({ invitationHash, invitationDueAt: retryAt })
      .where(and(due, eq(attendees.id, id), notExists(database.select({ id: eventCreditCodes.id }).from(eventCreditCodes)
        .where(eq(eventCreditCodes.claimedAttendeeEligibilityId, id)))))
      .returning({ email: attendees.normalizedEmail, firstName: attendees.firstName })
    if (!guest) continue

    const delivery = await sendParticipantNotificationEmail({ context: {} } as H3Event, {
      notificationType: 'simplified_claim_invitation',
      attendeeId: id,
      recipientEmail: guest.email,
      recipientDisplayName: guest.firstName,
      eventName: event.name,
      invitationUrl: `${url}#invite=${token}`
    }, { runtimeConfig, cloudflareEnv })
    if (shouldRetryDeliveryFailure(delivery)) continue
    await database.update(attendees).set({
      invitationDueAt: null,
      invitationSentAt: delivery.status === 'sent' ? new Date().toISOString() : null,
      invitationHash: delivery.status === 'sent' ? invitationHash : null
    }).where(and(eq(attendees.id, id), eq(attendees.invitationHash, invitationHash)))
  }
  if (pending.length === limit) await enqueue(worker, eventId)
}
