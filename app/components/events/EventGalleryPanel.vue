<script setup lang="ts">
import type { EventPhotoRecord } from '#shared/domains/events/photos'
import type { EventGalleryUploadItem, PendingGalleryPhotoChange } from '~/domains/events/gallery'

import 'photoswipe/style.css'

import type PhotoSwipeLightbox from 'photoswipe/lightbox'

import { useElementSize, useIntersectionObserver } from '@vueuse/core'

import EventGalleryPhotoCard from '~/components/events/molecules/EventGalleryPhotoCard.vue'
import EventGalleryUploadStatus from '~/components/events/molecules/EventGalleryUploadStatus.vue'
import { splitPhotosIntoMosaicColumns } from '~/domains/events/gallery'

interface EventGalleryFilterOption {
  label: string
  value: string
  count?: number
}

const props = withDefaults(defineProps<{
  description?: string
  /** The photos of the list on screen, as far as they are loaded. */
  photos: EventPhotoRecord[]
  /** How many photos the whole gallery holds. Without a value, the number of `photos`. */
  totalPhotoCount?: number | null
  /** One filter button for every list of the gallery. `activeFilter` names the list on screen. */
  filterOptions?: ReadonlyArray<EventGalleryFilterOption>
  /** The viewer manages the gallery: every photo gets its controls. */
  canManage?: boolean
  /** The viewer can add photos: the people who manage the gallery, and a participant who may add some. */
  canAddPhotos?: boolean
  /** One line above the photos about the list on screen. */
  listNote?: string
  /** True when the list on screen holds more photos than `photos`. The panel then asks for more near the end of the list. */
  hasMorePhotos?: boolean
  isLoadingMorePhotos?: boolean
  showCurationBadges?: boolean
  showUploader?: boolean
  isLoading?: boolean
  loadErrorMessage?: string
  /** Reads the gallery again. With it, the message about a failed read offers Retry. */
  retryLoad?: () => void
  mutationErrorMessage?: string
  isUploading?: boolean
  uploadingItems?: EventGalleryUploadItem[]
  pendingChange?: PendingGalleryPhotoChange | null
  addButtonLabel?: string
  emptyStateTitle?: string
  emptyStateDescription?: string
  emptyFilteredStateTitle?: string
  emptyFilteredStateDescription?: string
}>(), {
  description: '',
  totalPhotoCount: null,
  filterOptions: () => [],
  canManage: false,
  canAddPhotos: false,
  listNote: '',
  hasMorePhotos: false,
  isLoadingMorePhotos: false,
  showCurationBadges: false,
  showUploader: false,
  isLoading: false,
  loadErrorMessage: '',
  retryLoad: undefined,
  mutationErrorMessage: '',
  isUploading: false,
  uploadingItems: () => [],
  pendingChange: null,
  addButtonLabel: 'Add photos',
  emptyStateTitle: 'No gallery photos yet',
  emptyStateDescription: 'Gallery photos will appear here once they are available.',
  emptyFilteredStateTitle: 'No photos match this filter',
  emptyFilteredStateDescription: 'Try another gallery filter to keep browsing.'
})

const emit = defineEmits<{
  loadMorePhotos: []
  uploadPhotos: [files: File[]]
  deletePhoto: [photo: EventPhotoRecord]
  togglePublicVisibility: [payload: { photo: EventPhotoRecord, value: boolean }]
  toggleHighlight: [payload: { photo: EventPhotoRecord, value: boolean }]
  toggleHidden: [payload: { photo: EventPhotoRecord, value: boolean }]
}>()

const activeFilter = defineModel<string>('activeFilter', {
  default: 'all'
})

const fileInput = ref<HTMLInputElement | null>(null)
const dragDepth = ref(0)
const isDragTargetActive = ref(false)
// The people who manage the gallery and participants who add photos use the same upload control.
const canUpload = computed(() => props.canAddPhotos)
const photoCountLabel = computed(() => {
  const photoCount = props.totalPhotoCount ?? props.photos.length

  return `${photoCount} ${photoCount === 1 ? 'photo' : 'photos'}`
})
const showPhotos = computed(() => !props.loadErrorMessage && !props.isLoading)
const showFilterControls = computed(() => props.filterOptions.length > 0)
// The list on screen is empty, but the gallery holds photos in another list.
const hasFilteredEmptyState = computed(() =>
  typeof props.totalPhotoCount === 'number'
  && props.totalPhotoCount > 0
  && props.photos.length === 0
)
const resolvedEmptyStateTitle = computed(() => hasFilteredEmptyState.value ? props.emptyFilteredStateTitle : props.emptyStateTitle)
const resolvedEmptyStateDescription = computed(() => hasFilteredEmptyState.value ? props.emptyFilteredStateDescription : props.emptyStateDescription)
const canUseEmptyUploadTarget = computed(() => props.canManage && !hasFilteredEmptyState.value)

/**
 * Asks for the next photos of the list on screen, as long as the list has more and no answer is on
 * the way. After a failed read it stops asking, so a failing server is not asked again and again.
 * Retry starts it again.
 */
function askForMorePhotos() {
  if (props.hasMorePhotos && !props.isLoadingMorePhotos && !props.loadErrorMessage) {
    emit('loadMorePhotos')
  }
}

// The list loads its next photos by itself. `loadMoreMarker` covers the last part of the list.
// When it comes on screen, the person is near the end, and the panel asks for more photos. The
// template makes the marker anew whenever the number of photos changes (its `key`), and a new
// marker reports at once whether it is on screen. So a list that is still near its end after new
// photos arrived asks again, and a list that is not asks only once.
const loadMoreMarker = useTemplateRef<HTMLElement>('loadMoreMarker')

useIntersectionObserver(loadMoreMarker, (reports) => {
  if (reports.at(-1)?.isIntersecting) {
    askForMorePhotos()
  }
})

// The photos stand in the columns of a mosaic: every photo keeps its shape, and the next photo
// goes into the column that is the shortest (`splitPhotosIntoMosaicColumns`).
const photoMosaic = useTemplateRef<HTMLElement>('photoMosaic')
const { width: measuredMosaicWidth } = useElementSize(photoMosaic)
// Until the mosaic is measured, on the server and in the first moment in the browser, it lays its
// photos out for a phone.
const mosaicWidth = computed(() => measuredMosaicWidth.value || 360)
// The space between two cards in px: `gap-3` in the template.
const mosaicGap = 12
// The height of the line of controls under a picture in px (`EventGalleryPhotoCard`).
const cardControlsHeight = 52
// For the people who manage the gallery a column is at least 270 px wide, the width that the
// controls under a picture need. Pictures without controls can be narrower, so a narrow screen
// shows them one column more.
const mosaicColumnCount = computed(() => {
  if (mosaicWidth.value < 560) return props.canManage ? 1 : 2
  if (mosaicWidth.value < 840) return props.canManage ? 2 : 3

  return mosaicWidth.value < 1120 ? 3 : 4
})
// `mosaicGap` and `cardControlsHeight` only steer which column gets the next photo. A number that
// is a little off makes the columns a little less even, nothing more.
const photoColumns = computed(() => splitPhotosIntoMosaicColumns(props.photos, {
  columnCount: mosaicColumnCount.value,
  columnWidth: (mosaicWidth.value - (mosaicColumnCount.value - 1) * mosaicGap) / mosaicColumnCount.value,
  cardHeightBesidePicture: mosaicGap + (props.canManage ? cardControlsHeight : 0)
}))

function openFilePicker() {
  if (!canUpload.value || props.isUploading) {
    return
  }

  fileInput.value?.click()
}

function openFilePickerFromEmptyState() {
  if (!canUseEmptyUploadTarget.value) {
    return
  }

  openFilePicker()
}

function onFileInputChange(event: Event) {
  const input = event.target as HTMLInputElement | null
  const files = Array.from(input?.files ?? [])

  if (files.length > 0) {
    emit('uploadPhotos', files)
  }

  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

function hasDraggedFiles(event: DragEvent) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files')
}

function activateDropTarget(event: DragEvent) {
  if (!canUpload.value || props.isUploading || hasFilteredEmptyState.value || !hasDraggedFiles(event)) {
    return false
  }

  event.preventDefault()
  return true
}

function onDropTargetDragEnter(event: DragEvent) {
  if (!activateDropTarget(event)) {
    return
  }

  dragDepth.value += 1
  isDragTargetActive.value = true
}

function onDropTargetDragOver(event: DragEvent) {
  if (!activateDropTarget(event)) {
    return
  }

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy'
  }

  isDragTargetActive.value = true
}

function onDropTargetDragLeave(event: DragEvent) {
  if (!activateDropTarget(event)) {
    return
  }

  dragDepth.value = Math.max(0, dragDepth.value - 1)

  if (dragDepth.value === 0) {
    isDragTargetActive.value = false
  }
}

function onDropTargetDrop(event: DragEvent) {
  if (!activateDropTarget(event)) {
    return
  }

  const files = Array.from(event.dataTransfer?.files ?? [])
  dragDepth.value = 0
  isDragTargetActive.value = false

  if (files.length > 0) {
    emit('uploadPhotos', files)
  }
}

// The photo viewer (PhotoSwipe) of the list on screen. It exists as long as the mosaic is on the page.
let photoViewer: PhotoSwipeLightbox | undefined

/**
 * What the photo viewer needs to show one photo. `element` is the picture link of the photo in
 * the mosaic: the viewer opens out of that picture and closes back into it.
 */
function viewerSlideOf(photo: EventPhotoRecord | undefined) {
  if (!photo) return {}

  return {
    src: photo.originalUrl ?? undefined,
    msrc: photo.previewUrl ?? undefined,
    width: photo.width,
    height: photo.height,
    element: photoMosaic.value?.querySelector<HTMLElement>(`a[data-photoswipe-photo="${photo.id}"]`) ?? undefined
  }
}

watch(photoMosaic, async (mosaic, _previous, onCleanup) => {
  if (!mosaic) return

  const { default: PhotoSwipeLightbox } = await import('photoswipe/lightbox')
  if (mosaic !== photoMosaic.value) return

  const lightbox = new PhotoSwipeLightbox({
    showHideAnimationType: 'zoom',
    // The viewer stops at the first and at the last photo. Going round would lead from the first
    // photo to the last loaded one, which is not the last photo of a list that has more.
    loop: false,
    pswpModule: () => import('photoswipe')
  })
  // The viewer takes its photos from the photo list, not from the page. The mosaic keeps the
  // photos in columns, and the viewer leads through them in the order of the list.
  lightbox.addFilter('numItems', () => props.photos.length)
  lightbox.addFilter('itemData', (_slide, photoIndex) => viewerSlideOf(props.photos[photoIndex]))
  // The open viewer steps through the loaded photos. From the third last of them on it asks for
  // the next photos of the list, so the person can step on without closing the viewer.
  lightbox.on('change', () => {
    const openPhotoIndex = lightbox.pswp?.currIndex ?? 0

    if (openPhotoIndex >= props.photos.length - 3) {
      askForMorePhotos()
    }
  })
  lightbox.init()
  photoViewer = lightbox
  onCleanup(() => {
    photoViewer = undefined
    lightbox.destroy()
  })
}, { flush: 'post' })

/** Opens the photo viewer at the photo whose picture was clicked. */
function openClickedPhoto(click: MouseEvent) {
  const photoId = (click.target as Element).closest<HTMLElement>('a[data-photoswipe-photo]')?.dataset.photoswipePhoto
  const photoIndex = props.photos.findIndex(photo => photo.id === photoId)

  // Without the viewer, and for a click with a modifier key, the browser does what it does with
  // every link: it opens the full picture, for example in a new tab.
  if (!photoViewer || photoIndex < 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return

  click.preventDefault()
  photoViewer.loadAndOpen(photoIndex, undefined, { x: click.clientX, y: click.clientY })
}

// More photos arrived while the viewer is open. The slide after the former last photo was empty:
// it gets the first new photo, and the viewer shows its new photo count and its arrow to the
// next photo.
watch(() => props.photos.length, (_photoCount, formerPhotoCount) => {
  photoViewer?.pswp?.refreshSlideContent(formerPhotoCount)
}, { flush: 'post' })
</script>

<template>
  <AppCard class="rounded-xl !border !border-black/10 !bg-white/72 !shadow-[0_20px_40px_-24px_rgba(15,23,42,0.4)] !backdrop-blur-xl dark:!border-white/[0.10] dark:!bg-[#101010]/60">
    <template #header>
      <div class="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div class="space-y-2">
          <div class="flex flex-wrap items-center gap-3">
            <h2 class="text-lg font-semibold text-highlighted">
              Gallery
            </h2>
            <AppBadge
              v-if="showPhotos"
              color="neutral"
              variant="soft"
              class="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]"
            >
              {{ photoCountLabel }}
            </AppBadge>
          </div>
          <p
            v-if="description"
            class="max-w-3xl text-sm text-muted"
          >
            {{ description }}
          </p>
        </div>

        <input
          v-if="canUpload"
          ref="fileInput"
          type="file"
          accept="image/jpeg,image/png"
          multiple
          class="hidden"
          @change="onFileInputChange"
        >

        <div
          v-if="canUpload"
          class="flex shrink-0 flex-wrap items-center gap-3"
        >
          <AppButton
            color="primary"
            icon="i-lucide-upload"
            :loading="isUploading"
            @click="openFilePicker"
          >
            {{ addButtonLabel }}
          </AppButton>
        </div>
      </div>
    </template>

    <div class="space-y-5">
      <!-- A notice of the page that shows the gallery, for example what a participant does before adding photos. -->
      <slot name="notice" />

      <AppAlert
        v-if="mutationErrorMessage"
        color="error"
        variant="soft"
        title="Unable to update the gallery"
        :description="mutationErrorMessage"
      />

      <AppAlert
        v-if="loadErrorMessage"
        color="error"
        variant="soft"
        title="Unable to load the gallery"
        :description="loadErrorMessage"
        :retry="retryLoad"
      />

      <div
        v-if="showPhotos && (showFilterControls || $slots.filters)"
        class="flex flex-col gap-4"
      >
        <div class="flex min-w-0 flex-wrap items-center gap-2">
          <AppFilterButton
            v-for="option in filterOptions"
            :key="option.value"
            :pressed="activeFilter === option.value"
            :count="option.count"
            @click="activeFilter = option.value"
          >
            {{ option.label }}
          </AppFilterButton>
          <slot name="filters" />
        </div>
      </div>

      <div
        v-if="isLoading && !loadErrorMessage"
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <div
          v-for="placeholder in 6"
          :key="placeholder"
          class="aspect-[4/3] animate-pulse rounded-2xl bg-black/[0.05] dark:bg-white/[0.06]"
        />
      </div>

      <template v-else-if="showPhotos">
        <slot
          v-if="photos.length === 0 && $slots.empty"
          name="empty"
        />
        <div
          v-else-if="photos.length === 0"
          class="rounded-2xl border border-dashed px-6 py-10 text-center transition-colors dark:border-white/[0.08]"
          :class="canUseEmptyUploadTarget
            ? [
              'cursor-pointer',
              isDragTargetActive
                ? 'border-emerald-500/60 bg-emerald-500/[0.06] dark:border-emerald-400/60 dark:bg-emerald-400/[0.08]'
                : 'border-black/10 hover:border-black/18 hover:bg-black/[0.02] dark:border-white/[0.08] dark:hover:border-white/[0.14] dark:hover:bg-white/[0.03]'
            ]
            : 'border-black/10 dark:border-white/[0.08]'"
          :role="canUseEmptyUploadTarget ? 'button' : undefined"
          :tabindex="canUseEmptyUploadTarget ? 0 : undefined"
          :aria-disabled="canUseEmptyUploadTarget && isUploading ? 'true' : undefined"
          @click="openFilePickerFromEmptyState"
          @keydown.enter.prevent="openFilePickerFromEmptyState"
          @keydown.space.prevent="openFilePickerFromEmptyState"
          @dragenter="onDropTargetDragEnter"
          @dragover="onDropTargetDragOver"
          @dragleave="onDropTargetDragLeave"
          @drop="onDropTargetDrop"
        >
          <p class="text-base font-semibold text-highlighted">
            {{ resolvedEmptyStateTitle }}
          </p>
          <p class="mt-2 text-sm text-muted">
            {{ resolvedEmptyStateDescription }}
          </p>
          <p
            v-if="canUseEmptyUploadTarget"
            class="mt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
          >
            {{ isDragTargetActive ? 'Drop JPEG or PNG files here.' : 'Drop JPEG or PNG files here, or click to choose.' }}
          </p>
          <EventGalleryUploadStatus
            v-if="uploadingItems.length > 0"
            class="mx-auto mt-4 max-w-3xl text-left"
            :items="uploadingItems"
          />
        </div>

        <EventGalleryUploadStatus
          v-else-if="uploadingItems.length > 0"
          :items="uploadingItems"
        />

        <div
          v-if="photos.length > 0"
          class="relative"
          @dragenter="onDropTargetDragEnter"
          @dragover="onDropTargetDragOver"
          @dragleave="onDropTargetDragLeave"
          @drop="onDropTargetDrop"
        >
          <div class="space-y-4">
            <p
              v-if="listNote"
              class="text-sm text-muted"
            >
              {{ listNote }}
            </p>

            <!-- The mosaic: its columns stand next to each other, and `photoColumns` holds the photos of each column. A click on a picture opens the photo viewer. -->
            <div
              ref="photoMosaic"
              class="flex items-start gap-3"
              @click="openClickedPhoto"
            >
              <div
                v-for="(columnPhotos, columnIndex) in photoColumns"
                :key="columnIndex"
                class="flex min-w-0 flex-1 flex-col gap-3"
              >
                <EventGalleryPhotoCard
                  v-for="photo in columnPhotos"
                  :key="photo.id"
                  :photo="photo"
                  :show-uploader="showUploader"
                  :show-curation-badges="showCurationBadges"
                  :can-manage="canManage"
                  :has-pending-mutation="!!pendingChange"
                  :is-deleting="pendingChange?.photoId === photo.id && pendingChange.action === 'delete'"
                  :is-toggling-hidden="pendingChange?.photoId === photo.id && pendingChange.action === 'hidden'"
                  @delete="emit('deletePhoto', photo)"
                  @toggle-public-visibility="emit('togglePublicVisibility', { photo, value: $event })"
                  @toggle-highlight="emit('toggleHighlight', { photo, value: $event })"
                  @toggle-hidden="emit('toggleHidden', { photo, value: $event })"
                />
              </div>
            </div>

            <p
              v-if="isLoadingMorePhotos"
              class="text-center text-sm text-muted"
              role="status"
            >
              Loading more photos
            </p>
          </div>

          <!-- Covers the last 1500 px of the list, so the next photos are asked for before the person reaches the end. -->
          <div
            v-if="hasMorePhotos"
            ref="loadMoreMarker"
            :key="photos.length"
            class="pointer-events-none absolute inset-x-0 bottom-0 h-[1500px]"
            aria-hidden="true"
          />

          <div
            v-if="canUpload && isDragTargetActive"
            class="pointer-events-none absolute inset-0 flex items-center justify-center rounded-3xl border-2 border-dashed border-emerald-500/70 bg-emerald-500/[0.08] p-6"
          >
            <div class="rounded-full bg-white/92 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-highlighted shadow-[0_16px_40px_-24px_rgba(15,23,42,0.45)] dark:bg-[#111111]/95 dark:text-white">
              Drop photos to add them
            </div>
          </div>
        </div>
      </template>
    </div>
  </AppCard>
</template>

<style>
/*
 * The photo viewer hides its previous and next arrows on touch screens, where people swipe.
 * The gallery shows them there too, so a person on a phone sees that there are more photos.
 * The viewer is added to the end of the page, outside this component, so the rule is not scoped.
 */
.pswp--touch .pswp__button--arrow {
  visibility: visible;
}
</style>
