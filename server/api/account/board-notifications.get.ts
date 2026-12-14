import { and, eq, isNull, ne, sql } from 'drizzle-orm'

import type { BoardNotificationState } from '#shared/domains/events/board'
import { defineStructuredOperationApiHandler, defineStructuredRouteOperation } from '#server/application/operations/route-operation'
import { requirePlatformActor } from '#server/auth/actor'
import { getDatabase } from '#server/database/client'
import { events, eventBoardPosts as posts, userApplications as applications } from '#server/database/schema'
import { apiData } from '#server/http/api-response'

export const applicationOperation = defineStructuredRouteOperation({
  id: 'get.account.board-notifications',
  domain: 'participation',
  description: 'Read the latest announcement and personal answer times for confirmed events.',
  rest: { method: 'GET', path: '/api/account/board-notifications' },
  input: {},
  output: 'data',
  capabilities: ['platform_user'],
  effect: 'read'
}, async (event) => {
  const { platformUser } = await requirePlatformActor(event)
  // Two indexed lookups per active registration. Message text stays on the board.
  const boards: BoardNotificationState[] = await getDatabase(event).select({
    eventId: events.id,
    name: events.name,
    slug: events.slug,
    announcement: sql<string | null>`(
      SELECT max(coalesce(${posts.answeredAt}, ${posts.createdAt})) FROM ${posts}
      WHERE ${posts.eventId} = ${events.id} AND ${posts.kind} = 'announcement'
    )`,
    answer: sql<string | null>`(
      SELECT max(${posts.answeredAt}) FROM ${posts}
      WHERE ${posts.eventId} = ${events.id} AND ${posts.authorUserId} = ${applications.userId}
        AND ${posts.answeredAt} IS NOT NULL AND ${posts.isTeamQuestion} = 0
    )`
  }).from(applications).innerJoin(events, eq(events.id, applications.eventId))
    .where(and(eq(applications.userId, platformUser.id), eq(applications.status, 'approved'),
      isNull(events.hiddenAt), ne(events.state, 'draft'), ne(events.state, 'completed')))
  return apiData({ userId: platformUser.id, boards })
})

export default defineStructuredOperationApiHandler(applicationOperation)
