import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

import { defineStructuredOperationApiHandler, defineStructuredRouteOperation } from '#server/application/operations/route-operation'
import { requirePlatformActor } from '#server/auth/actor'
import { writeAuditLog } from '#server/database/audit-log'
import { getDatabase } from '#server/database/client'
import { eventRoleAssignments } from '#server/database/schema'
import { requireEventAdmin, roleAssignmentParamsSchema } from '#server/domains/events'
import { getStaffCertificateAssignment } from '#server/domains/events/certificates'
import { ApiError } from '#server/http/api-error'
import { apiData } from '#server/http/api-response'
import { parseValidatedBody, parseValidatedParams } from '#server/http/validation'

const revocation = z.object({ revoked: z.boolean() })

export const applicationOperation = defineStructuredRouteOperation({
  id: 'post.events.by-eventId.staff.by-userId.actions.set-certificate-revocation',
  domain: 'administration',
  description: 'POST /api/events/:eventId/staff/:userId/actions/set-certificate-revocation',
  rest: { method: 'POST', path: '/api/events/:eventId/staff/:userId/actions/set-certificate-revocation' },
  input: { params: roleAssignmentParamsSchema, body: revocation },
  output: 'data',
  capabilities: ['event_admin'],
  effect: 'destructive_update'
}, async (h3Event) => {
  const { platformUser } = await requirePlatformActor(h3Event)
  const { eventId, userId } = parseValidatedParams(h3Event, roleAssignmentParamsSchema)
  const { revoked } = await parseValidatedBody(h3Event, revocation)
  const database = getDatabase(h3Event)
  const { event } = await requireEventAdmin(h3Event, eventId)
  const assignment = await getStaffCertificateAssignment(database, event, userId)
  if (revoked && (assignment.certificateHiddenAt || assignment.certificateRevokedAt)) {
    throw new ApiError({
      statusCode: 409,
      code: 'certificate_not_available',
      message: 'Only currently available certificates can be revoked.'
    })
  }
  if (!revoked && !assignment.certificateRevokedAt) return apiData({ certificateRevokedAt: null })

  const certificateRevokedAt = revoked ? new Date().toISOString() : null
  await database.update(eventRoleAssignments)
    .set({ certificateRevokedAt, certificateRevokedByUserId: revoked ? platformUser.id : null })
    .where(and(eq(eventRoleAssignments.id, assignment.id), eq(eventRoleAssignments.isStaff, true)))

  await writeAuditLog(database, {
    actorUserId: platformUser.id,
    entityType: 'event_role_assignment',
    entityId: assignment.id,
    action: revoked ? 'event_role_assignment.certificate_revoked' : 'event_role_assignment.certificate_restored',
    metadata: { eventId, userId, previousCertificateRevokedAt: assignment.certificateRevokedAt }
  })
  return apiData({ certificateRevokedAt })
})

export default defineStructuredOperationApiHandler(applicationOperation)
