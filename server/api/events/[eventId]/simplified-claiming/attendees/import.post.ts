import { readMultipartFormData } from 'h3'
import { z } from 'zod'

import { requirePlatformActor } from '#server/auth/actor'
import { writeAuditLog } from '#server/database/audit-log'
import { getDatabase } from '#server/database/client'
import { enqueueApplicationReviewEmailMessage } from '#server/domains/applications/review-email-queue'
import {
  countExistingAttendees,
  isSimplifiedClaimWindowOpen,
  mergeSimplifiedClaimingAttendees,
  getSimplifiedClaimingSummary,
  parseLumaAttendeeCsv,
  simplifiedClaimingAttendeeImportLimits
} from '#server/domains/credits/simplified-claiming'
import { requireEventAdmin, routeIdParamsSchema } from '#server/domains/events'
import { assertGuard } from '#server/domains/lifecycle-guard'
import { defineApiHandler } from '#server/http/api-handler'
import { ApiError } from '#server/http/api-error'
import { apiData } from '#server/http/api-response'
import { parseValidatedParams } from '#server/http/validation'

export default defineApiHandler(async (h3Event) => {
  const actor = await requirePlatformActor(h3Event)
  const { eventId } = parseValidatedParams(h3Event, routeIdParamsSchema)
  const database = getDatabase(h3Event)
  const { event } = await requireEventAdmin(h3Event, eventId)

  assertGuard(event.eventType === 'meetup' && event.simplifiedClaimingEnabled, {
    statusCode: 409,
    code: 'simplified_claiming_disabled',
    message: 'Enable simplified attendee claiming before importing Luma attendees.'
  })

  const multipart = await readMultipartFormData(h3Event)
  const action = z.enum(['preview', 'import', 'import_and_email']).safeParse(
    multipart?.find(part => part.name === 'action')?.data.toString()
  )
  if (!action.success) {
    throw new ApiError({ statusCode: 400, code: 'invalid_import_action', message: 'Choose how to import attendees.' })
  }
  const filePart = multipart?.find(part => part.name === 'file')

  if (!filePart?.data || filePart.data.byteLength === 0) {
    throw new ApiError({
      statusCode: 400,
      code: 'simplified_claiming_attendee_file_missing',
      message: 'Upload the Luma guest CSV.'
    })
  }
  assertGuard(filePart.data.byteLength <= simplifiedClaimingAttendeeImportLimits.maxBytes, {
    statusCode: 413,
    code: 'simplified_claiming_attendee_file_too_large',
    message: 'The Luma CSV must be 5 MB or smaller.'
  })

  let parsed: ReturnType<typeof parseLumaAttendeeCsv>
  try {
    parsed = parseLumaAttendeeCsv(new TextDecoder().decode(filePart.data))
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    throw new ApiError({
      statusCode: 400,
      code: 'simplified_claiming_attendee_csv_invalid',
      message: 'The uploaded file is not a valid Luma CSV.'
    })
  }

  const summary = await getSimplifiedClaimingSummary(database, event)
  const canEmail = isSimplifiedClaimWindowOpen(event) && summary.availableInventoryCount > 0
    && summary.issues.every(issue => issue.code === 'attendees_missing')
  const counts = {
    parsedRowCount: parsed.parsedRowCount,
    approvedRowCount: parsed.approvedRowCount,
    checkedInRowCount: parsed.checkedInRowCount,
    eligibleCount: parsed.rows.length
  }
  if (action.data === 'preview') {
    const existing = await countExistingAttendees(database, eventId, parsed.rows)
    return apiData({
      ...counts, newCount: parsed.rows.length - existing, canEmail,
      availableSets: Math.min(...summary.offers.map(offer => offer.availableCount), summary.availableInventoryCount)
    })
  }

  const invite = action.data === 'import_and_email'
  assertGuard(!invite || canEmail, {
    statusCode: 409, code: 'claim_invitations_unavailable',
    message: 'Open registration and prepare the giveaways before sending invitations.'
  })
  const newCount = await mergeSimplifiedClaimingAttendees(database, eventId, parsed.rows, invite)
  const invitationCount = invite ? newCount : 0
  const enqueue = invitationCount
    ? await enqueueApplicationReviewEmailMessage(h3Event, { notificationType: 'simplified_claim_invitations', eventId })
    : null

  await writeAuditLog(database, {
    actorUserId: actor.platformUser.id,
    entityType: 'event',
    entityId: eventId,
    action: 'event.simplified_claiming_attendees_imported',
    metadata: { eventId, ...counts, newCount, invitationCount, enqueue: enqueue?.status ?? null }
  })
  return apiData({ ...counts, newCount, invitationCount, attendeeCount: summary.attendeeCount + newCount })
})
