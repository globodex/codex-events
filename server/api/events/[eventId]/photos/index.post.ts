import { eq } from 'drizzle-orm'
import { readMultipartFormData } from 'h3'

import { writeAuditLog } from '#server/database/audit-log'
import { eventPhotos } from '#server/database/schema'
import { defineApiHandler } from '#server/http/api-handler'
import { apiData } from '#server/http/api-response'
import { ApiError } from '#server/http/api-error'
import {
  assertParticipantPhotoLimit,
  assertValidEventPhotoPart,
  chunkEventPhotoRowsForInsert,
  getEventPhotoCapturedAt,
  getEventPhotoDimensions,
  getImagesBinding,
  eventPhotoObjectKey,
  putEventPhotoObject,
  requireEventPhotoUploadAccess,
  splitOffPhotosAlreadyInGallery
} from '#server/domains/events/photos'
import {
  eventPhotoContentSha256,
  eventPhotoStoredVariantObjectKeys,
  storeEventPhotoVariants
} from '#server/domains/events/photo-stored-variants'
import { getEventImagesBucket } from '#server/domains/events/images'
import { routeIdParamsSchema } from '#server/domains/events'
import { assertAuthenticatedUploadRateLimit } from '#server/utils/rate-limit'
import { parseValidatedParams } from '#server/http/validation'
import type { EventPhotoUploadResult } from '#shared/domains/events/photos'

/**
 * Adds photos to the gallery of an event. The people who manage the gallery add photos of the
 * event team. A participant who may add photos adds participant photos. Both go through the
 * same file checks and the same upload rate limit.
 *
 * A photo is listed only when its original and its two stored variants (the preview and the full
 * display picture) are in the bucket. An upload that fails takes all of its files out again.
 *
 * A file whose content the gallery already holds is not stored again. The answer names the photos
 * that were added and the files that were left out.
 */
export default defineApiHandler(async (h3Event) => {
  const { eventId } = parseValidatedParams(h3Event, routeIdParamsSchema)
  const { actor, database, isParticipantUpload } = await requireEventPhotoUploadAccess(h3Event, eventId)
  await assertAuthenticatedUploadRateLimit(h3Event, `authenticated-upload:${actor.platformUser.id}`)
  const multipart = await readMultipartFormData(h3Event)
  const fileParts = (multipart ?? []).filter(part => part.name === 'file')

  if (fileParts.length === 0) {
    throw new ApiError({
      statusCode: 400,
      code: 'event_photo_file_required',
      message: 'At least one event photo file is required.'
    })
  }

  // Every file is checked and gets its fingerprint before anything is stored.
  const checkedFiles: Array<ReturnType<typeof assertValidEventPhotoPart> & { contentSha256: string }> = []

  for (const part of fileParts) {
    const validFile = assertValidEventPhotoPart(part)

    checkedFiles.push({
      ...validFile,
      contentSha256: await eventPhotoContentSha256(validFile.data)
    })
  }

  const { newFiles, skippedFiles } = await splitOffPhotosAlreadyInGallery(database, eventId, checkedFiles)
  const uploadResult = (added: EventPhotoUploadResult['added']) => apiData<EventPhotoUploadResult>({
    added,
    skipped: skippedFiles.map(file => ({ fileName: file.fileName }))
  })

  if (newFiles.length === 0) {
    return uploadResult([])
  }

  // Only new photos count toward the limit of a participant.
  if (isParticipantUpload) {
    await assertParticipantPhotoLimit(database, {
      eventId,
      userId: actor.platformUser.id,
      newPhotoCount: newFiles.length
    })
  }

  const preparedFiles: Array<(typeof newFiles)[number] & {
    width: number
    height: number
    capturedAt: string | null
  }> = []

  for (const file of newFiles) {
    preparedFiles.push({
      ...file,
      ...await getEventPhotoDimensions(h3Event, file.data),
      capturedAt: getEventPhotoCapturedAt(file.data)
    })
  }

  const uploadedAt = new Date().toISOString()
  const createdRows = preparedFiles.map((file) => {
    const id = crypto.randomUUID()

    return {
      id,
      eventId,
      uploadedByUserId: actor.platformUser.id,
      objectKey: eventPhotoObjectKey(eventId, id),
      imageRevision: 1,
      fileName: file.fileName,
      isPubliclyVisible: false,
      isHighlighted: false,
      isParticipantUpload,
      contentType: file.contentType,
      width: file.width,
      height: file.height,
      variantsStoredAt: uploadedAt,
      contentSha256: file.contentSha256,
      createdAt: file.capturedAt ?? uploadedAt
    }
  })

  const bucket = getEventImagesBucket(h3Event)
  const images = getImagesBinding(h3Event)
  const stagedKeys: string[] = []
  let submitted = false
  try {
    for (const [index, row] of createdRows.entries()) {
      const file = preparedFiles[index]!
      stagedKeys.push(row.objectKey, ...eventPhotoStoredVariantObjectKeys(row.objectKey))
      await putEventPhotoObject(h3Event, row.objectKey, {
        contentType: file.contentType,
        data: file.data
      })
      await storeEventPhotoVariants({ images, bucket, objectKey: row.objectKey, data: file.data })
    }

    // One D1 transaction covers every chunk. The quota trigger sees every preceding row.
    const [first, ...rest] = chunkEventPhotoRowsForInsert(createdRows)
    submitted = true
    await database.batch([
      database.insert(eventPhotos).values(first!),
      ...rest.map(chunk => database.insert(eventPhotos).values(chunk))
    ])
  } catch (error) {
    // A lost acknowledgement can follow a successful D1 commit. All rows share one transaction.
    const committed = submitted && await database.query.eventPhotos.findFirst({
      columns: { id: true }, where: eq(eventPhotos.id, createdRows[0]!.id)
    })
    if (!committed) {
      await Promise.all(stagedKeys.map(key => bucket.delete(key)))
      throw error
    }
  }

  for (const row of createdRows) {
    await writeAuditLog(database, {
      actorUserId: actor.platformUser.id,
      entityType: 'event_photo',
      entityId: row.id,
      action: 'event_photo.created',
      metadata: {
        eventId,
        fileName: row.fileName
      }
    })
  }

  return uploadResult(createdRows.map(row => ({ id: row.id, fileName: row.fileName })))
})
