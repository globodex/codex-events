import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

import { defineStructuredOperationApiHandler, defineStructuredRouteOperation } from '#server/application/operations/route-operation'
import { requirePlatformActor } from '#server/auth/actor'
import { writeAuditLog } from '#server/database/audit-log'
import { getDatabase } from '#server/database/client'
import { eventRoleAssignments } from '#server/database/schema'
import { getVisibleEventOrThrow, routeIdParamsSchema } from '#server/domains/events'
import { getStaffCertificateAssignment } from '#server/domains/events/certificates'
import { apiData } from '#server/http/api-response'
import { parseValidatedBody, parseValidatedParams } from '#server/http/validation'

const visibility = z.object({ hidden: z.boolean() })

export const applicationOperation = defineStructuredRouteOperation({
  id: 'post.events.by-eventId.staff.me.actions.set-certificate-visibility',
  domain: 'participation',
  description: 'POST /api/events/:eventId/staff/me/actions/set-certificate-visibility',
  rest: { method: 'POST', path: '/api/events/:eventId/staff/me/actions/set-certificate-visibility' },
  input: { params: routeIdParamsSchema, body: visibility },
  output: 'data',
  capabilities: ['event_staff'],
  effect: 'update'
}, async (h3Event) => {
  const { platformUser } = await requirePlatformActor(h3Event)
  const { eventId } = parseValidatedParams(h3Event, routeIdParamsSchema)
  const { hidden } = await parseValidatedBody(h3Event, visibility)
  const database = getDatabase(h3Event)
  const event = await getVisibleEventOrThrow(h3Event, eventId)
  const assignment = await getStaffCertificateAssignment(database, event, platformUser.id)
  const certificateHiddenAt = hidden ? new Date().toISOString() : null

  await database.update(eventRoleAssignments)
    .set({ certificateHiddenAt })
    .where(and(eq(eventRoleAssignments.id, assignment.id), eq(eventRoleAssignments.isStaff, true)))

  await writeAuditLog(database, {
    actorUserId: platformUser.id,
    entityType: 'event_role_assignment',
    entityId: assignment.id,
    action: hidden ? 'event_role_assignment.certificate_hidden' : 'event_role_assignment.certificate_published',
    metadata: { eventId, userId: platformUser.id }
  })
  return apiData({ certificateHiddenAt })
})

export default defineStructuredOperationApiHandler(applicationOperation)
