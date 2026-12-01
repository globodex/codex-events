import {
  countEventPhotosByListView,
  getEventPhotoViewer,
  listEventPhotoPage,
  mayAddParticipantPhotos,
  mustFinishCheckInFlowToAddPhotos
} from '#server/domains/events/photos'
import type { AccountEventGalleryPage } from '#shared/domains/events/account-event-gallery-page'
import { accountEventGalleryPageSchema } from '#shared/domains/events/account-event-gallery-page'
import { eventPhotoPageSize, offeredEventPhotoListViews } from '#shared/domains/events/photos'
import { assertGuard } from '#server/domains/lifecycle-guard'
import { defineAccountEventPageRoute } from './account-event-page-contract'
import { getAccountEventPageAccess } from './account-event-page-context'

export const accountEventGalleryPageRoute = defineAccountEventPageRoute({
  page: 'gallery',
  schema: accountEventGalleryPageSchema,
  authorize: async (context) => {
    if (getEventPhotoViewer(context.authorization).canManage) {
      return
    }

    const access = await getAccountEventPageAccess(context)
    assertGuard(access.application?.status === 'approved', {
      statusCode: 403,
      code: 'event_photo_access_required',
      message: 'This operation requires approved participant access or an explicit event role.',
      details: { eventId: context.event.id }
    })
  },
  /**
   * The gallery page holds one named list of photos, not the whole gallery: the list that the
   * request asks for (`galleryView`), with as many of its oldest photos as the request asks for
   * (`galleryRows`). The page asks for more rows when the person nears the end of the list.
   */
  load: async (context, query): Promise<AccountEventGalleryPage> => {
    const person = {
      event: context.event,
      viewer: getEventPhotoViewer(context.authorization),
      // `context.access` holds the registration of every caller without a role in the event.
      // A caller with a role manages the gallery and never adds participant photos, so their
      // registration is not read here.
      application: context.access?.application
    }
    const canAddParticipantPhotos = mayAddParticipantPhotos(person)
    const viewCounts = await countEventPhotosByListView(context.database, context.event.id, person.viewer)
    const offeredViews = offeredEventPhotoListViews(viewCounts, {
      managesGallery: person.viewer.canManage,
      canAddParticipantPhotos
    })
    // A list that the gallery does not offer this caller (any more) falls back to the opening list.
    const view = offeredViews.find(offeredView => offeredView === query.galleryView) ?? offeredViews[0] ?? null
    const photos = view
      ? (await listEventPhotoPage(context.database, context.event.id, person.viewer, {
          view,
          page: 1,
          page_size: query.galleryRows ?? eventPhotoPageSize
        })).photos
      : []

    return {
      view,
      photos,
      viewCounts,
      canAddParticipantPhotos,
      mustFinishCheckInFlowToAddPhotos: mustFinishCheckInFlowToAddPhotos(person)
    }
  }
})
