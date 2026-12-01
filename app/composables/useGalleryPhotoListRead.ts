import type { Ref, ShallowRef } from 'vue'

import type { AccountEventGalleryPage } from '#shared/domains/events/account-event-gallery-page'
import type { EventPhotoListView } from '#shared/domains/events/photos'

import { computed, ref, watch } from 'vue'

import { eventPhotoPageSize } from '#shared/domains/events/photos'

/** What the gallery page request asks the server for. */
export interface GalleryPhotoListRead {
  /** The named list to show. Null asks for the list that the gallery opens with. */
  view: EventPhotoListView | null
  /** How many of the oldest photos of that list the page asks for. Nearing the end of the list raises it. */
  rows: number
}

export function createGalleryPhotoListRead(read: Partial<GalleryPhotoListRead> = {}): GalleryPhotoListRead {
  return {
    view: read.view ?? null,
    rows: read.rows ?? eventPhotoPageSize
  }
}

/**
 * The photo list of the gallery page: which named list it shows, and how much of it is loaded.
 *
 * Both change what the one gallery request asks the server for (`serverRead`). So the photos on
 * screen are always one answer of the server, also after a photo was added, changed or removed:
 * the page reads the same list with the same number of rows again.
 */
export function useGalleryPhotoListRead(list: {
  /** The loaded gallery page, or null while there is none. */
  page: Ref<AccountEventGalleryPage | null>
  /** True while the gallery request runs. */
  isReading: Ref<boolean>
  /** The read of the gallery request. Another list or more rows replace it. */
  serverRead: ShallowRef<GalleryPhotoListRead>
}) {
  /** The list whose filter button is pressed: the asked list while its answer is on the way, then the answered list. */
  const shownView = computed(() =>
    (list.isReading.value ? list.serverRead.value.view : null) ?? list.page.value?.view ?? null
  )

  /** True while the photos on screen still belong to another list than the pressed filter button. */
  const isSwitchingView = computed(() => list.page.value !== null && list.page.value.view !== shownView.value)

  /** True when the list holds more photos than the page has loaded. */
  const hasMore = computed(() => {
    const page = list.page.value

    return page !== null && page.view !== null && page.photos.length < page.viewCounts[page.view]
  })

  /** True from the request for more photos until the gallery request has finished. */
  const isLoadingMore = ref(false)

  /** Shows another named list, from its start. */
  function showView(view: EventPhotoListView) {
    list.serverRead.value = createGalleryPhotoListRead({ view })
  }

  /** Asks the server for one step more of the list on screen. */
  function loadMore() {
    const page = list.page.value

    if (!page || !hasMore.value || list.isReading.value) {
      return
    }

    isLoadingMore.value = true
    list.serverRead.value = createGalleryPhotoListRead({
      view: page.view,
      rows: page.photos.length + eventPhotoPageSize
    })
  }

  watch(list.isReading, (isReading) => {
    if (!isReading) {
      isLoadingMore.value = false
    }
  })

  return {
    hasMore,
    isLoadingMore,
    isSwitchingView,
    loadMore,
    shownView,
    showView
  }
}
