import { readRawBody, type H3Event } from 'h3'
import { z } from 'zod'

import { writeAuditLog } from '#server/database/audit-log'
import { getDatabase, type AppDatabase } from '#server/database/client'
import type { events } from '#server/database/schema'
import {
  isEventLumaAttendanceSyncEnabled,
  isEventLumaGuestListEnabled,
  isEventLumaSyncEnabled,
  withdrawUserApplicationWithAdminPolicy
} from '#server/domains/applications'
import { recordFirstApplicationCheckIn } from '#server/domains/applications/check-in'
import { findEventApplicationByLumaEmail } from '#server/domains/applications/luma-email'
import { applyLumaGuestWebhookUpdate } from '#server/domains/applications/luma-guest-list-sync'
import {
  extractLumaAttendanceCheckInEvent,
  extractLumaGuestCancellationEvent,
  extractLumaGuestStatusEvent,
  resolveLumaAttendanceGuestEmail,
  verifyLumaWebhookRequest
} from '#server/domains/applications/luma-webhooks'
import { mergeSimplifiedClaimingAttendees, normalizeLumaEmail } from '#server/domains/credits/simplified-claiming'
import { getEventOrThrow } from '#server/domains/events'
import { defineApiHandler } from '#server/http/api-handler'
import { apiData } from '#server/http/api-response'
import { parseValidatedParams } from '#server/http/validation'

const eventLumaWebhookParamsSchema = z.object({
  slug: z.string().trim().min(1)
})

function acknowledgeLumaWebhook() {
  return apiData({
    status: 'acknowledged'
  })
}

/**
 * For an event that uses the Luma guest list: stores the guest status from a registration or
 * update delivery in the private list and updates the matching application.
 */
async function refreshLumaGuestFromWebhook(
  h3Event: H3Event,
  database: AppDatabase,
  event: typeof events.$inferSelect,
  rawBody: string,
  webhookId: string | null
) {
  const { guestStatusEvent } = extractLumaGuestStatusEvent(rawBody)

  if (!guestStatusEvent) return false
  if (guestStatusEvent.eventApiId !== event.lumaEventApiId?.trim()) return true

  const guestEmail = await resolveLumaAttendanceGuestEmail(h3Event, guestStatusEvent, {
    lumaApiKey: event.lumaApiKey
  })

  if (!guestEmail) return true

  await applyLumaGuestWebhookUpdate({
    h3Event,
    database,
    event,
    guestEmail,
    approvalStatus: guestStatusEvent.approvalStatus,
    checkedInAt: isEventLumaAttendanceSyncEnabled(event) ? guestStatusEvent.checkedInAt : null,
    webhookId
  })
  return true
}

export default defineApiHandler(async (h3Event) => {
  const { slug: eventId } = parseValidatedParams(h3Event, eventLumaWebhookParamsSchema)
  const rawBody = await readRawBody(h3Event, 'utf8') ?? ''
  const database = getDatabase(h3Event)
  const event = await getEventOrThrow(database, eventId)

  const { webhookId } = await verifyLumaWebhookRequest(h3Event, rawBody, {
    webhookSecret: event.lumaWebhookSecret
  })

  if (isEventLumaGuestListEnabled(event) && await refreshLumaGuestFromWebhook(h3Event, database, event, rawBody, webhookId)) {
    return acknowledgeLumaWebhook()
  }

  const { envelope, cancellationEvent } = extractLumaGuestCancellationEvent(rawBody)

  if (envelope.type !== 'guest.updated') {
    return acknowledgeLumaWebhook()
  }

  if (cancellationEvent) {
    if (cancellationEvent.eventApiId !== event.lumaEventApiId?.trim() || !isEventLumaSyncEnabled(event)) {
      return acknowledgeLumaWebhook()
    }

    const guestEmail = await resolveLumaAttendanceGuestEmail(h3Event, cancellationEvent, {
      lumaApiKey: event.lumaApiKey
    })

    if (!guestEmail) {
      return acknowledgeLumaWebhook()
    }

    const match = await findEventApplicationByLumaEmail(database, event.id, guestEmail)

    if (!match) {
      return acknowledgeLumaWebhook()
    }

    await withdrawUserApplicationWithAdminPolicy({
      h3Event,
      database,
      event,
      application: match.application,
      actorUserId: null,
      trigger: 'luma_cancellation'
    })

    return acknowledgeLumaWebhook()
  }

  const { attendanceEvent } = extractLumaAttendanceCheckInEvent(rawBody)

  if (!attendanceEvent?.checkedInAt || !attendanceEvent.eventApiId) {
    return acknowledgeLumaWebhook()
  }

  if (attendanceEvent.eventApiId !== event.lumaEventApiId?.trim() || !isEventLumaAttendanceSyncEnabled(event)) {
    return acknowledgeLumaWebhook()
  }

  const guestEmail = await resolveLumaAttendanceGuestEmail(h3Event, attendanceEvent, {
    lumaApiKey: event.lumaApiKey
  })

  if (!guestEmail) {
    return acknowledgeLumaWebhook()
  }

  if (event.simplifiedClaimingEnabled) {
    const email = z.string().trim().email().safeParse(guestEmail)
    if (email.success) {
      await mergeSimplifiedClaimingAttendees(database, event.id, [{
        normalizedEmail: normalizeLumaEmail(email.data),
        firstName: null,
        familyName: null
      }])
    }
    return acknowledgeLumaWebhook()
  }

  const matchingApplication = (await findEventApplicationByLumaEmail(database, event.id, guestEmail))?.application

  if (!matchingApplication) {
    return acknowledgeLumaWebhook()
  }

  const recordedAt = new Date().toISOString()
  const checkedInApplication = await recordFirstApplicationCheckIn(database, {
    applicationId: matchingApplication.id,
    source: 'luma',
    checkedInAt: attendanceEvent.checkedInAt,
    recordedAt
  })

  if (!checkedInApplication) {
    // Not approved, or already checked in by Luma, staff, or a simplified claim.
    return acknowledgeLumaWebhook()
  }

  await writeAuditLog(database, {
    entityType: 'user_application',
    entityId: matchingApplication.id,
    action: 'user_application.luma_check_in_recorded',
    metadata: {
      eventId: event.id,
      eventApiId: attendanceEvent.eventApiId,
      guestId: attendanceEvent.guestId,
      guestEmail,
      checkedInAt: attendanceEvent.checkedInAt,
      ...(webhookId ? { webhookId } : {})
    },
    createdAt: recordedAt
  })

  return acknowledgeLumaWebhook()
})
