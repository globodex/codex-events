import { boardPostSchema } from '#shared/domains/events/board'
import { defineStructuredOperationApiHandler, defineStructuredRouteOperation } from '#server/application/operations/route-operation'
import { routeSlugParamsSchema } from '#server/domains/events'
import { resolveAccountEventPageContext } from '#server/domains/events/account-event-page-context'
import { publishBoardPost } from '#server/domains/events/board'
import { apiData } from '#server/http/api-response'
import { parseValidatedBody, parseValidatedParams } from '#server/http/validation'

export const applicationOperation = defineStructuredRouteOperation({
  id: 'post.account.events.by-slug.board',
  domain: 'participation',
  description: 'Post a participant question, announcement, staff reply or staff-authored Q&A for an event.',
  rest: { method: 'POST', path: '/api/account/events/:slug/board' },
  input: { params: routeSlugParamsSchema, body: boardPostSchema },
  output: 'data',
  capabilities: ['platform_user'],
  effect: 'create'
}, async (event) => {
  const { slug } = parseValidatedParams(event, routeSlugParamsSchema)
  const context = await resolveAccountEventPageContext(event, slug)
  const post = await parseValidatedBody(event, boardPostSchema)
  return apiData(await publishBoardPost(context, post))
})

export default defineStructuredOperationApiHandler(applicationOperation)
