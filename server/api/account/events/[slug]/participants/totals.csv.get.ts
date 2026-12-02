import { assertEventAdminAccess } from '#server/auth/authorization'
import { routeSlugParamsSchema } from '#server/domains/events'
import { resolveAccountEventPageContext } from '#server/domains/events/account-event-page-context'
import { buildParticipantTotalsCsv } from '#server/domains/events/participant-totals-csv'
import { defineApiHandler } from '#server/http/api-handler'
import { measureRequestPhase } from '#server/http/request-timing'
import { parseValidatedParams } from '#server/http/validation'

export default defineApiHandler(async (h3Event) => {
  const { slug } = parseValidatedParams(h3Event, routeSlugParamsSchema)
  const context = await resolveAccountEventPageContext(h3Event, slug)
  await measureRequestPhase(h3Event, 'authorization', () => assertEventAdminAccess(context.authorization))
  const csv = await measureRequestPhase(h3Event, 'd1', () => buildParticipantTotalsCsv(context))

  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${context.event.slug}-participant-totals.csv"`,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff'
    }
  })
})
