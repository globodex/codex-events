import { defineApiHandler } from '#server/http/api-handler'
import { ApiError } from '#server/http/api-error'
import {
  protectedApiCacheControl,
  protectedApiCdnCacheControl,
  protectedGalleryPictureCacheControl
} from '#server/http/cache-policy'
import { eventPhotoStoredVariantObjectKey } from '#server/domains/events/photo-stored-variants'
import {
  createEventPhotoDownloadResponse,
  createEventPhotoVariantResponse,
  getEventPhotoObject,
  getEventPhotoRecordOrThrow,
  eventPhotoImageQuerySchema,
  eventPhotoParamsSchema,
  requireEventPhotoReadAccess
} from '#server/domains/events/photos'
import {
  parseValidatedParams,
  parseValidatedQuery
} from '#server/http/validation'

export default defineApiHandler(async (h3Event) => {
  const { eventId, photoId } = parseValidatedParams(h3Event, eventPhotoParamsSchema)
  const query = parseValidatedQuery(h3Event, eventPhotoImageQuerySchema)
  const { database, viewer } = await requireEventPhotoReadAccess(h3Event, eventId)
  const photo = await getEventPhotoRecordOrThrow(database, eventId, photoId, viewer)

  if (query.v && query.v !== String(photo.imageRevision)) {
    throw new ApiError({
      statusCode: 404,
      code: 'event_photo_not_found',
      message: 'The requested event photo version was not found.',
      details: {
        eventId,
        photoId
      }
    })
  }

  if (!photo.objectKey) {
    throw new ApiError({
      statusCode: 404,
      code: 'event_photo_not_found',
      message: 'The requested event photo was not found.',
      details: {
        eventId,
        photoId
      }
    })
  }

  // A download sends the uploaded original. Every other request sends a stored variant of the photo.
  const photoObject = await getEventPhotoObject(
    h3Event,
    query.download ? photo.objectKey : eventPhotoStoredVariantObjectKey(photo.objectKey, query.variant)
  )

  if (!photoObject) {
    throw new ApiError({
      statusCode: 404,
      code: 'event_photo_not_found',
      message: 'The requested event photo was not found.',
      details: {
        eventId,
        photoId
      }
    })
  }

  if (query.download) {
    return createEventPhotoDownloadResponse(photoObject, photo)
  }

  // The person's own browser may keep a picture whose address names the revision of the photo.
  return createEventPhotoVariantResponse(photoObject, {
    cacheControl: query.v ? protectedGalleryPictureCacheControl : protectedApiCacheControl,
    cdnCacheControl: protectedApiCdnCacheControl,
    variesByCookie: true
  })
})
