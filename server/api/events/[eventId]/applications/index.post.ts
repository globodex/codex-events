import { eq } from 'drizzle-orm'

import { requirePlatformActor } from '#server/auth/actor'
import { writeAuditLog } from '#server/database/audit-log'
import { getDatabase } from '#server/database/client'
import { eventTracks, userApplications } from '#server/database/schema'
import { defineStructuredOperationApiHandler, defineStructuredRouteOperation } from '#server/application/operations/route-operation'
import { ApiError } from '#server/http/api-error'
import { apiData } from '#server/http/api-response'
import { isEventLinkedToLuma } from '#server/domains/applications/luma-config'
import { assertLumaEmailFreeInEvent } from '#server/domains/applications/luma-email'
import { findEventLumaGuestStanding } from '#server/domains/applications/luma-guest-list'
import { applySavedLumaCheckIn } from '#server/domains/applications/luma-guest-list-sync'
import { lookupLumaEventGuestByEmail } from '#server/domains/applications/luma-sync-queue'
import {
  assertCurrentApplicationTermsAcceptance,
  assertEventAllowsApplications,
  assertInPersonAttendanceCommitment,
  assertNoExistingApplication,
  assertUserMeetsEventProfileRequirements,
  getInitialApplicationLumaSyncStatus,
  isEventLumaGuestListEnabled,
  isEventLumaSyncEnabled,
  serializeRegistrationDetailsJson,
  serializeUserApplication,
  submitApplicationBodySchema
} from '#server/domains/applications'
import { applyPostRegistrationApplicationOutcome } from '#server/domains/applications/review-finalization'
import { createApplicationWithSubmittedTalkProposal } from '#server/domains/applications/talk-proposal-registration'
import { getVisibleEventOrThrow, routeIdParamsSchema } from '#server/domains/events'
import { assertGuard } from '#server/domains/lifecycle-guard'
import { parseValidatedBody, parseValidatedParams } from '#server/http/validation'
import {
  buildRegistrationAnswerRecords,
  getRegistrationAnswerIssues
} from '#shared/domains/applications/registration-answers'
import { parseCustomQuestionsJson } from '#shared/domains/events/custom-questions'

export const applicationOperation = defineStructuredRouteOperation({
  id: 'post.events.by-eventId.applications',
  domain: 'participation',
  description: 'POST /api/events/:eventId/applications',
  rest: { method: 'POST', path: '/api/events/:eventId/applications' },
  input: { params: routeIdParamsSchema, body: submitApplicationBodySchema },
  output: 'data',
  capabilities: ['platform_user'],
  effect: 'create'
}, async (h3Event) => {
  const actor = await requirePlatformActor(h3Event)
  const { eventId } = parseValidatedParams(h3Event, routeIdParamsSchema)
  const body = await parseValidatedBody(h3Event, submitApplicationBodySchema)
  const database = getDatabase(h3Event)
  const event = await getVisibleEventOrThrow(h3Event, eventId)

  assertEventAllowsApplications(event)
  assertUserMeetsEventProfileRequirements(actor.platformUser, event)
  assertInPersonAttendanceCommitment(event, body)

  const registrationQuestions = parseCustomQuestionsJson(event.registrationQuestionsJson)
  const answerIssues = getRegistrationAnswerIssues(registrationQuestions, body.registrationAnswers)

  assertGuard(answerIssues.length === 0, {
    statusCode: 422,
    code: 'registration_answers_invalid',
    message: answerIssues[0]?.message ?? 'The answers are invalid.',
    details: { questions: answerIssues.map(issue => issue.questionId) }
  })

  await assertNoExistingApplication(database, eventId, actor.platformUser.id)
  const currentTermsDocument = await assertCurrentApplicationTermsAcceptance(
    database,
    event,
    body.applicationTermsDocumentId
  )
  const lumaEmail = actor.platformUser.lumaEmail?.trim() ?? ''

  if (isEventLumaGuestListEnabled(event)) {
    // Only people on the private Luma guest list can register. Luma itself is not called here.
    // A waiting guest may register and stays `submitted` until Luma approves them.
    const guestStanding = await findEventLumaGuestStanding(database, eventId, lumaEmail)

    if (guestStanding === null || guestStanding === 'declined') {
      throw new ApiError({
        statusCode: 409,
        code: 'luma_registration_required',
        message: 'Register for this event on Luma first, then come back and register here. We could not find an active Luma registration for the Luma email you entered.',
        details: {
          eventId
        }
      })
    }
  }

  if (lumaEmail && isEventLinkedToLuma(event)) {
    // A Luma email belongs to one active registration of the event (see `luma-email.ts`).
    await assertLumaEmailFreeInEvent(
      database,
      { eventId, lumaEmail, exceptUserId: actor.platformUser.id },
      'This Luma email is already connected to another registration for this event. If you registered with another account, sign in with that account. Otherwise ask the event team for help.'
    )
  }

  if (isEventLumaSyncEnabled(event) && lumaEmail) {
    const lumaGuestLookup = await lookupLumaEventGuestByEmail({
      lumaEventApiId: event.lumaEventApiId!.trim(),
      lumaApiKey: event.lumaApiKey!.trim(),
      lumaEmail
    }, {
      runtimeConfig: useRuntimeConfig(h3Event)
    })

    if (lumaGuestLookup.status === 'not_found') {
      throw new ApiError({
        statusCode: 409,
        code: 'luma_registration_required',
        message: 'Luma registration is mandatory for this event, and we could not find any guest with the Luma email you entered.',
        details: {
          eventId
        }
      })
    }

    if (lumaGuestLookup.status === 'lookup_failed') {
      console.error('Luma registration validation skipped after lookup failure.', {
        eventId,
        userId: actor.platformUser.id,
        reason: lumaGuestLookup.reason
      })
    }
  }

  const requestedSelectedTrackId = body.selectedTrackId.trim()
  let selectedTrackId: string | null = null

  // A Hackathon registration can name one of the event's tracks. No other event has tracks.
  if (requestedSelectedTrackId) {
    const trackRows = event.eventType === 'hackathon'
      ? await database.query.eventTracks.findMany({
          columns: { id: true },
          where: eq(eventTracks.eventId, eventId)
        })
      : []

    if (!trackRows.some(track => track.id === requestedSelectedTrackId)) {
      throw new ApiError({
        statusCode: 400,
        code: 'event_track_invalid',
        message: 'The selected track is not valid for this event.',
        details: {
          eventId,
          trackId: requestedSelectedTrackId
        }
      })
    }

    selectedTrackId = requestedSelectedTrackId
  }

  const registrationDetailsJson = serializeRegistrationDetailsJson(event, {
    registrationTeamIntent: body.registrationTeamIntent,
    registrationTeamMembers: body.registrationTeamMembers,
    inPersonAttendanceCommitment: body.inPersonAttendanceCommitment,
    whyThisEvent: body.whyThisEvent,
    proofOfExecutionUrl: body.proofOfExecutionUrl,
    aiKnowledgeLevel: body.aiKnowledgeLevel
  })

  const submissionTime = new Date()
  const submittedAt = submissionTime.toISOString()
  const applicationId = crypto.randomUUID()
  const lumaSyncStatus = getInitialApplicationLumaSyncStatus(event)
  const applicationValues = {
    id: applicationId,
    eventId,
    userId: actor.platformUser.id,
    status: 'submitted',
    preApprovalStatus: null,
    lumaSyncStatus,
    selectedTrackId,
    submittedAt,
    reviewedAt: null,
    reviewedByUserId: null,
    applicationTermsDocumentId: currentTermsDocument?.id ?? null,
    applicationTermsAcceptedAt: currentTermsDocument ? submittedAt : null,
    registrationDetailsJson,
    registrationAnswersJson: JSON.stringify(buildRegistrationAnswerRecords(registrationQuestions, body.registrationAnswers)),
    createdAt: submittedAt,
    updatedAt: submittedAt
  } satisfies typeof userApplications.$inferInsert

  let createdApplication: typeof userApplications.$inferSelect | undefined

  if (body.talkProposal) {
    const created = await createApplicationWithSubmittedTalkProposal({
      database,
      event,
      application: applicationValues,
      proposal: body.talkProposal,
      now: submissionTime
    })
    createdApplication = created.application

    await writeAuditLog(database, {
      actorUserId: actor.platformUser.id,
      entityType: 'talk_proposal',
      entityId: created.proposal.id,
      action: 'talk_proposal.created',
      metadata: { eventId }
    })
    await writeAuditLog(database, {
      actorUserId: actor.platformUser.id,
      entityType: 'talk_proposal',
      entityId: created.proposal.id,
      action: 'talk_proposal.submitted',
      metadata: { eventId }
    })
  } else {
    await database.insert(userApplications).values(applicationValues)
    createdApplication = await database.query.userApplications.findFirst({
      where: eq(userApplications.id, applicationId)
    })
  }

  if (!createdApplication) {
    throw new ApiError({
      statusCode: 500,
      code: 'user_application_creation_failed',
      message: 'The application could not be created.',
      details: {
        eventId,
        userId: actor.platformUser.id
      }
    })
  }

  const applicationRecord = await applyPostRegistrationApplicationOutcome({
    h3Event,
    database,
    event,
    application: createdApplication,
    applicant: actor.platformUser,
    outcomeAt: submittedAt
  })

  const registration = await applySavedLumaCheckIn(database, event, applicationRecord)
  return apiData(serializeUserApplication(registration, {
    applicationTermsDocument: currentTermsDocument
  }))
})

export default defineStructuredOperationApiHandler(applicationOperation)
