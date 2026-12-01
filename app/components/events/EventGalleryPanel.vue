<script setup lang="ts">
import type { EventPhotoRecord } from '#shared/domains/events/photos'
import type { EventGalleryUploadItem, PendingGalleryPhotoChange } from '~/domains/events/gallery'

import 'photoswipe/style.css'

import type PhotoSwipeLightbox from 'photoswipe/lightbox'

import { useIntersectionObserver } from '@vueuse/core'

import EventGalleryPhotoCard from '~/components/events/molecules/EventGalleryPhotoCard.vue'
import EventGalleryUploadStatus from '~/components/events/molecules/EventGalleryUploadStatus.vue'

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
const galleryElement = ref<HTMLElement | null>(null)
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

// The list loads its next photos by itself. `loadMoreMarker` covers the last part of the list:
// while it is on screen, the person is near the end, and the panel asks for more photos.
const loadMoreMarker = useTemplateRef<HTMLElement>('loadMoreMarker')
const isNearEndOfList = shallowRef(false)

useIntersectionObserver(loadMoreMarker, ([entry]) => {
  isNearEndOfList.value = entry?.isIntersecting ?? false
})

watchEffect(() => {
  if (isNearEndOfList.value) {
    askForMorePhotos()
  }
})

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

// The photo viewer (PhotoSwipe) of the photo grid. It exists as long as the grid is on the page.
let photoViewer: PhotoSwipeLightbox | undefined

// PhotoSwipe listens for clicks on the gallery, including photos added after it mounts.
watch(galleryElement, async (gallery, _previous, onCleanup) => {
  if (!gallery) return

  const { default: PhotoSwipeLightbox } = await import('photoswipe/lightbox')
  if (gallery !== galleryElement.value) return

  const lightbox = new PhotoSwipeLightbox({
    gallery,
    children: 'a[data-photoswipe-photo]',
    showHideAnimationType: 'zoom',
    // The viewer stops at the first and at the last photo. Going round would lead from the first
    // photo to the last loaded one, which is not the last photo of a list that has more.
    loop: false,
    pswpModule: () => import('photoswipe')
  })
  // The open viewer steps through the photos on the page. From the third last of them on it asks
  // for the next photos of the list, so the person can step on without closing the viewer.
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

// The open viewer read the photo links of the page when it opened. After more photos arrived it
// reads the links again. The slide after the former last photo was empty: it gets the first new
// photo, and the viewer shows its new photo count and its arrow to the next photo.
watch(() => props.photos.length, (_photoCount, formerPhotoCount) => {
  const openViewer = photoViewer?.pswp
  const photoLinks = openViewer?.options.dataSource

  if (!openViewer || !photoLinks || Array.isArray(photoLinks)) return

  photoLinks.items = undefined
  openViewer.refreshSlideContent(formerPhotoCount)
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
        v-if="showPhotos && showFilterControls"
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
        <div
          v-if="photos.length === 0"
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
          <!-- The lightbox opens every photo link inside this element. -->
          <div
            ref="galleryElement"
            class="space-y-4"
          >
            <p
              v-if="listNote"
              class="text-sm text-muted"
            >
              {{ listNote }}
            </p>

            <!-- `items-start`: a card is as tall as its own photo, also next to a taller one. -->
            <div class="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <EventGalleryPhotoCard
                v-for="photo in photos"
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
