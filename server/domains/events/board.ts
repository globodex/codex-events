import { and, count, desc, eq, isNull, sql } from 'drizzle-orm'

import type { BoardPost } from '#shared/domains/events/board'
import { eventBoardPosts as posts } from '#server/database/schema'
import { ApiError } from '#server/http/api-error'
import { assertGuard } from '#server/domains/lifecycle-guard'
import { getAccountEventPageAccess, type AccountEventPageContext } from './account-event-page-context'

export function isBoardOpen({ event }: AccountEventPageContext) {
  return !event.hiddenAt && event.state !== 'draft' && event.state !== 'completed'
}

export function canReadBoard({ authorization, access }: AccountEventPageContext) {
  return authorization.canViewParticipantsAndTeams || authorization.canReviewThroughAssignment
    || access?.application?.status === 'approved'
}

// The workspace strip needs only the latest announcement and counts until someone expands it.
export function loadBoardStrip(context: AccountEventPageContext) {
  return canReadBoard(context) ? loadBoard(context, 0) : null
}

export async function loadBoard(context: AccountEventPageContext, rows: number) {
  const { database, event, actor, authorization } = context
  const message = { id: posts.id, body: posts.body, createdAt: posts.createdAt }
  const newest = [desc(sql`coalesce(${posts.answeredAt}, ${posts.createdAt})`), desc(posts.id)]
  const eventQuestions = and(eq(posts.eventId, event.id), eq(posts.kind, 'question'))
  const announcementLimit = Math.max(1, rows)
  const [{ application }, announcements, [counts], questions] = await Promise.all([
    getAccountEventPageAccess(context),
    database.select(message).from(posts)
      .where(and(eq(posts.eventId, event.id), eq(posts.kind, 'announcement')))
      .orderBy(...newest).limit(announcementLimit + 1),
    database.select({
      questionCount: count(),
      unansweredCount: sql<number>`count(*) - count(${posts.answeredAt})`
    }).from(posts).where(eventQuestions),
    rows === 0
      ? []
      : database.select({
          ...message,
          isTeamQuestion: posts.isTeamQuestion,
          mine: sql<boolean>`${posts.authorUserId} = ${actor.platformUser.id} AND ${posts.isTeamQuestion} = 0`.mapWith(Boolean),
          answer: posts.answer,
          answeredAt: posts.answeredAt
        }).from(posts).where(eventQuestions)
          .orderBy(...newest).limit(rows)
  ])
  return {
    isOpen: isBoardOpen(context),
    canPostAnnouncements: authorization.isStaff || authorization.isEventAdmin,
    canAsk: application?.status === 'approved',
    announcements: announcements.slice(0, announcementLimit),
    hasMoreAnnouncements: announcements.length > announcementLimit,
    questionCount: counts!.questionCount,
    unansweredCount: counts!.unansweredCount,
    questions
  }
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
    id, eventId: event.id, authorUserId: userId, body: post.body, createdAt: now,
    kind: post.kind === 'qa' ? 'question' : post.kind,
    ...(post.kind === 'qa' && {
      isTeamQuestion: true, answer: post.answer, answeredByUserId: userId, answeredAt: now
    })
  })
  return { id }
}
