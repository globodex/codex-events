import { defineStructuredOperationApiHandler, defineStructuredRouteOperation } from '#server/application/operations/route-operation'
import { parseValidatedParams } from '#server/http/validation'
import { routeSlugParamsSchema } from '#server/domains/events'
import { accountEventPageQuerySchema, executeAccountEventPageRoute } from '#server/domains/events/account-event-page-contract'
import { accountEventBoardPageRoute } from '#server/domains/events/account-event-board-page'

export const applicationOperation = defineStructuredRouteOperation({
  id: 'get.account.events.by-slug.board',
  domain: 'participation',
  description: 'GET /api/account/events/:slug/board',
  rest: { method: 'GET', path: '/api/account/events/:slug/board' },
  input: { params: routeSlugParamsSchema, query: accountEventPageQuerySchema.pick({ boardRows: true, includeEventShell: true }).optional() },
  output: 'data',
  capabilities: ['platform_user'],
  effect: 'read'
}, async (h3Event) => {
  const { slug } = parseValidatedParams(h3Event, routeSlugParamsSchema)
  return await executeAccountEventPageRoute(h3Event, slug, accountEventBoardPageRoute)
})

export default defineStructuredOperationApiHandler(applicationOperation)
