import { defineStructuredOperationApiHandler, defineStructuredRouteOperation } from '#server/application/operations/route-operation'
import { apiList } from '#server/http/api-response'
import {
  countEventPhotosByListView,
  listEventPhotoPage,
  listEventPhotosQuerySchema,
  requireEventPhotoReadAccess
} from '#server/domains/events/photos'
import { routeIdParamsSchema } from '#server/domains/events'
import { parseValidatedParams, parseValidatedQuery } from '#server/http/validation'

export const applicationOperation = defineStructuredRouteOperation({
  id: 'get.events.by-eventId.photos',
  domain: 'administration',
  description: 'GET /api/events/:eventId/photos',
  rest: { method: 'GET', path: '/api/events/:eventId/photos' },
  input: { params: routeIdParamsSchema, query: listEventPhotosQuerySchema },
  output: 'list',
  capabilities: ['platform_user'],
  effect: 'read'
}, async (h3Event) => {
  const { eventId } = parseValidatedParams(h3Event, routeIdParamsSchema)
  const query = parseValidatedQuery(h3Event, listEventPhotosQuerySchema)
  const { database, viewer } = await requireEventPhotoReadAccess(h3Event, eventId)
  const { photos, total } = await listEventPhotoPage(database, eventId, viewer, query)

  return apiList(photos, {
    page: query.page,
    pageSize: query.page_size,
    total,
    viewCounts: await countEventPhotosByListView(database, eventId, viewer)
  })
})

export default defineStructuredOperationApiHandler(applicationOperation)
