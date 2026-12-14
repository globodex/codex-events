import { and, eq, isNull } from 'drizzle-orm'

import type { BoardPost } from '#shared/domains/events/board'
import { eventBoardPosts as posts } from '#server/database/schema'
import { ApiError } from '#server/http/api-error'
import { assertGuard } from '#server/domains/lifecycle-guard'
import { getAccountEventPageAccess, type AccountEventPageContext } from './account-event-page-context'

export function isBoardOpen({ event }: AccountEventPageContext) {
  return !event.hiddenAt && event.state !== 'draft' && event.state !== 'completed'
}

function requireOpenBoard(context: AccountEventPageContext) {
  assertGuard(isBoardOpen(context), {
    code: 'board_closed',
    message: 'This message board is closed.'
  })
}

async function requireParticipant(context: AccountEventPageContext) {
  const { application } = await getAccountEventPageAccess(context)
  if (application?.status !== 'approved') {
    throw new ApiError({
      statusCode: 403,
      code: 'board_participant_required',
      message: 'You need a confirmed registration for this event.'
    })
  }
}

export async function publishBoardPost(context: AccountEventPageContext, post: BoardPost) {
  const { actor, authorization, database, event } = context
  if (post.kind === 'question') {
    await requireParticipant(context)
  } else {
    assertGuard(authorization.isStaff || authorization.isEventAdmin, {
      statusCode: 403,
      code: 'board_staff_required',
      message: 'Only event staff and admins can post announcements or answer questions.'
    })
  }
  requireOpenBoard(context)
  const userId = actor.platformUser.id
  const now = new Date().toISOString()
  if (post.kind === 'answer') {
    // Checking for an open question in the write keeps a second reply from replacing the first.
    const [answered] = await database.update(posts)
      .set({ answer: post.body, answeredByUserId: userId, answeredAt: now })
      .where(and(eq(posts.eventId, event.id), eq(posts.id, post.questionId),
        eq(posts.kind, 'question'), isNull(posts.answer)))
      .returning({ id: posts.id })
    assertGuard(answered, {
      code: 'board_question_unavailable',
      message: 'This question has already been answered or is no longer available.'
    })
    return { id: post.questionId }
  }

  const id = crypto.randomUUID()
  await database.insert(posts).values({
    id, eventId: event.id, authorUserId: userId, kind: post.kind, body: post.body, createdAt: now
  })
  return { id }
}
