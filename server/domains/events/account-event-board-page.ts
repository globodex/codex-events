import { and, desc, eq, sql } from 'drizzle-orm'

import { accountEventBoardPageSchema, boardPageSize } from '#shared/domains/events/board'
import { eventBoardPosts as posts } from '#server/database/schema'
import { assertGuard } from '#server/domains/lifecycle-guard'
import { defineAccountEventPageRoute } from './account-event-page-contract'
import { getAccountEventPageAccess } from './account-event-page-context'
import { isBoardOpen } from './board'

export const accountEventBoardPageRoute = defineAccountEventPageRoute({
  page: 'board',
  schema: accountEventBoardPageSchema,
  authorize: ({ authorization, access }) => {
    assertGuard(authorization.canViewParticipantsAndTeams || authorization.canReviewThroughAssignment
      || access?.application?.status === 'approved', {
      statusCode: 403,
      code: 'board_access_required',
      message: 'Only confirmed participants and the event team can view this board.'
    })
  },
  load: async (context, query) => {
    const { database, event, actor, authorization } = context
    const { application } = await getAccountEventPageAccess(context)
    const limit = query.boardRows ?? boardPageSize
    const message = { id: posts.id, body: posts.body, createdAt: posts.createdAt }
    // A new reply brings an older question back to the first page.
    const newest = [desc(sql`coalesce(${posts.answeredAt}, ${posts.createdAt})`), desc(posts.id)]
    const [announcements, questions] = await Promise.all([
      database.select(message).from(posts)
        .where(and(eq(posts.eventId, event.id), eq(posts.kind, 'announcement')))
        .orderBy(...newest).limit(limit + 1),
      database.select({
        ...message,
        mine: sql<boolean>`${posts.authorUserId} = ${actor.platformUser.id}`.mapWith(Boolean),
        answer: posts.answer,
        answeredAt: posts.answeredAt
      }).from(posts)
        .where(and(eq(posts.eventId, event.id), eq(posts.kind, 'question')))
        .orderBy(...newest).limit(limit + 1)
    ])
    return {
      isOpen: isBoardOpen(context),
      canPostAnnouncements: authorization.isStaff || authorization.isEventAdmin,
      canAsk: application?.status === 'approved',
      announcements: announcements.slice(0, limit),
      questions: questions.slice(0, limit),
      hasMore: announcements.length > limit || questions.length > limit
    }
  }
})
