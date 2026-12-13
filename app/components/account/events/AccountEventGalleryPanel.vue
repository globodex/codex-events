<script setup lang="ts">
import type { EventPhotoListView, EventPhotoRecord, EventPhotoUploadResult } from '#shared/domains/events/photos'
import type { ApiDataResponse } from '~/lib/api'
import type { PendingGalleryPhotoChange } from '~/domains/events/gallery'
import type { AccountEventGalleryPage } from '#shared/domains/events/account-event-gallery-page'

import AccountEventNextStepNotice from '~/components/account/events/molecules/AccountEventNextStepNotice.vue'
import GallerySelfie from '~/components/account/events/molecules/GallerySelfie.vue'
import EventGalleryPanel from '~/components/events/EventGalleryPanel.vue'
import { normalizeApiError } from '~/lib/api'
import {
  createEventGalleryUploadBatches,
  createEventGalleryUploadItems,
  describeEventGalleryUpload
} from '~/domains/events/gallery'
import { useApiClient } from '~/composables/useApiClient'
import { offeredEventPhotoListViews } from '#shared/domains/events/photos'

const props = withDefaults(defineProps<{
  eventId: string
  eventSlug: string
  canManage: boolean
  /** The gallery page: one named photo list, as far as it is loaded, and the counts of every list. */
  page: AccountEventGalleryPage | null
  /** The list whose filter button is pressed. Null while the gallery offers no list. */
  shownView: EventPhotoListView | null
  /** True while the photos of `page` still belong to another list than `shownView`. */
  isSwitchingView: boolean
  /** True when the list on screen holds more photos than `page` has loaded. */
  hasMorePhotos: boolean
  isLoadingMorePhotos: boolean
  /** Reads the list on screen again, with as many photos as it has loaded. */
  refreshPage: (eventSlug: string) => Promise<void>
  /** The page that shows the next-step card. Null when the event shows no next-step card. */
  nextStepHref: string | null
  loadErrorMessage?: string
}>(), {
  loadErrorMessage: ''
})

const emit = defineEmits<{
  showView: [view: EventPhotoListView]
  loadMorePhotos: []
}>()

const apiFetch = useApiClient()
const toast = useToast()
const eventId = computed(() => props.eventId.trim())
const canManage = computed(() => props.canManage)
// The server decides who adds photos as a participant. The gallery page carries its answer.
const canAddParticipantPhotos = computed(() => props.page?.canAddParticipantPhotos ?? false)
const canUpload = computed(() => canManage.value || canAddParticipantPhotos.value)
// The people who manage the gallery add photos of the event team. A participant adds participant photos.
const listOfNewPhotos = computed<EventPhotoListView>(() => canManage.value ? 'event-team' : 'participants')
const mutationErrorMessage = ref('')
const pendingPhotoChange = shallowRef<PendingGalleryPhotoChange | null>(null)
const isUploading = ref(false)
const uploadingItems = ref(createEventGalleryUploadItems([]))
const canSearch = computed(() => Boolean(props.page) && !canManage.value && !props.loadErrorMessage)
const {
  saved, open: showMine, matches, busy, progress, total, skipped, error: searchError, search, close, forget
} = useGalleryFaceSearch(eventId, canSearch)
const photos = computed(() => showMine.value ? matches.value ?? [] : props.page?.photos ?? [])

function showGalleryList(view: string) {
  close()
  emit('showView', view as EventPhotoListView)
}

// Every photo of the gallery that the viewer may see: the photos of the event team and those from participants.
const galleryPhotoCount = computed(() =>
  props.page ? props.page.viewCounts['event-team'] + props.page.viewCounts.participants : 0
)

// The people who manage the gallery sort its photos. Everyone else browses them.
const listLabels = computed<Record<EventPhotoListView, string>>(() => ({
  'event-team': canManage.value ? 'All' : 'All photos',
  'highlighted': canManage.value ? 'Highlighted' : 'Highlights',
  'not-highlighted': 'Not highlighted',
  'public': 'Public',
  'participants': 'From participants'
}))
// One filter button for every list that the gallery offers this viewer, with the size of the list.
const galleryFilterOptions = computed(() => {
  const page = props.page

  if (!page) {
    return []
  }

  return offeredEventPhotoListViews(page.viewCounts, {
    managesGallery: canManage.value,
    canAddParticipantPhotos: page.canAddParticipantPhotos
  }).map(view => ({
    label: listLabels.value[view],
    value: view,
    count: page.viewCounts[view]
  }))
})
// The description explains the controls of the people who manage the gallery. Participants have none.
const panelDescription = computed(() => canManage.value
  ? 'Upload the full event archive, mark the strongest photos as highlights, and choose which images also appear on the public page.'
  : ''
)
// A participant who adds photos learns who sees them, next to the list they go into.
const listNote = computed(() => {
  if (showMine.value) return 'Possible matches. Only you can see this list.'
  return props.shownView === 'participants' && canAddParticipantPhotos.value
    ? 'Other participants and the event team can see your photos.'
    : ''
})
const emptyStateDescription = computed(() => {
  if (canManage.value) {
    return 'Upload the first JPEG or PNG image to start the event gallery.'
  }

  return canAddParticipantPhotos.value
    ? 'Add the first one.'
    : 'Gallery photos will appear here once the event team adds them.'
})
// What an empty list says while other lists of the gallery hold photos.
const emptyListDescription = computed(() => props.shownView === 'participants' && canAddParticipantPhotos.value
  ? 'No participant has added a photo yet. Add the first one.'
  : 'Switch filters to keep browsing the event gallery.'
)

async function uploadPhotos(files: File[]) {
  if (showMine.value || !canUpload.value || files.length === 0 || isUploading.value) {
    return
  }

  mutationErrorMessage.value = ''
  uploadingItems.value = createEventGalleryUploadItems(files)
  isUploading.value = true
  const eventSlug = props.eventSlug
  const targetEventId = eventId.value
  const uploadBatches = createEventGalleryUploadBatches(files)
  let sentFileCount = 0
  // The server leaves out a file whose content the gallery already holds, so not every sent file is added.
  let addedCount = 0
  let skippedCount = 0

  try {
    for (const batch of uploadBatches) {
      const formData = new FormData()

      for (const file of batch) {
        formData.append('file', file)
      }

      const { data: result } = await apiFetch<ApiDataResponse<EventPhotoUploadResult>>(`/api/events/${targetEventId}/photos`, {
        method: 'POST',
        body: formData
      })

      sentFileCount += batch.length
      addedCount += result.added.length
      skippedCount += result.skipped.length
      uploadingItems.value = createEventGalleryUploadItems(files.slice(sentFileCount))
    }

    toast.add({
      ...describeEventGalleryUpload(addedCount, skippedCount),
      color: addedCount > 0 ? 'success' : 'neutral'
    })
  } catch (error) {
    const errorMessage = normalizeApiError(error).message
    mutationErrorMessage.value = addedCount > 0
      ? `${addedCount} ${addedCount === 1 ? 'photo was' : 'photos were'} added before the upload stopped. ${errorMessage}`
      : errorMessage
  } finally {
    // An upload that stopped halfway also added photos. The gallery then shows the list that the
    // new photos went into, from its start, or reads that list again when it is already on screen.
    if (addedCount > 0 && props.shownView !== listOfNewPhotos.value) {
      emit('showView', listOfNewPhotos.value)
    } else if (addedCount > 0) {
      await props.refreshPage(eventSlug)
    }
    uploadingItems.value = []
    isUploading.value = false
  }
}

async function changePhoto(
  photo: EventPhotoRecord,
  action: PendingGalleryPhotoChange['action'],
  request: () => Promise<unknown>,
  success: { title: string, description: string }
) {
  if (!canManage.value || pendingPhotoChange.value) return

  const eventSlug = props.eventSlug
  pendingPhotoChange.value = { photoId: photo.id, action }
  mutationErrorMessage.value = ''
  try {
    await request()
    await props.refreshPage(eventSlug)
    toast.add({ ...success, color: 'success' })
  } catch (error) {
    mutationErrorMessage.value = normalizeApiError(error).message
  } finally {
    pendingPhotoChange.value = null
  }
}

function deletePhoto(photo: EventPhotoRecord) {
  if (!window.confirm(`Delete ${photo.fileName ?? 'this photo'} from the event gallery?`)) return

  return changePhoto(photo, 'delete', () =>
    apiFetch(`/api/events/${eventId.value}/photos/${photo.id}`, { method: 'DELETE' }), {
    title: 'Photo removed',
    description: 'The gallery was updated.'
  })
}

function togglePublicVisibility({ photo, value }: { photo: EventPhotoRecord, value: boolean }) {
  return changePhoto(photo, 'public-visibility', () =>
    apiFetch(`/api/events/${eventId.value}/photos/${photo.id}/public-visibility`, {
      method: 'PATCH',
      body: { isPubliclyVisible: value }
    }), {
    title: value ? 'Added to public gallery' : 'Removed from public gallery',
    description: value ? 'The image now appears on the public event page.' : 'The image is now visible only in the protected gallery.'
  })
}

function toggleHighlight({ photo, value }: { photo: EventPhotoRecord, value: boolean }) {
  return changePhoto(photo, 'highlight', () =>
    apiFetch(`/api/events/${eventId.value}/photos/${photo.id}/highlight`, {
      method: 'PATCH',
      body: { isHighlighted: value }
    }), {
    title: value ? 'Photo highlighted' : 'Highlight removed',
    description: value ? 'The image now appears in the highlighted gallery view.' : 'The image remains available in all photos.'
  })
}

function toggleHidden({ photo, value }: { photo: EventPhotoRecord, value: boolean }) {
  return changePhoto(photo, 'hidden', () =>
    apiFetch(`/api/events/${eventId.value}/photos/${photo.id}/hidden`, {
      method: 'PATCH',
      body: { isHidden: value }
    }), {
    title: value ? 'Photo hidden' : 'Photo shown again',
    description: value ? 'Participants no longer see this photo.' : 'Participants see this photo again.'
  })
}
</script>

<template>
  <EventGalleryPanel
    :active-filter="showMine ? 'mine' : props.shownView ?? ''"
    :description="panelDescription"
    :photos="photos"
    :total-photo-count="galleryPhotoCount"
    :filter-options="galleryFilterOptions"
    :can-manage="canManage"
    :can-add-photos="canUpload && !showMine"
    :list-note="listNote"
    :has-more-photos="props.hasMorePhotos && !showMine"
    :is-loading-more-photos="props.isLoadingMorePhotos && !showMine"
    :show-curation-badges="true"
    :show-uploader="true"
    :is-loading="(!props.page && !props.loadErrorMessage) || props.isSwitchingView"
    :load-error-message="props.loadErrorMessage"
    :retry-load="() => props.refreshPage(props.eventSlug)"
    :mutation-error-message="mutationErrorMessage"
    :is-uploading="isUploading"
    :uploading-items="uploadingItems"
    :pending-change="pendingPhotoChange"
    add-button-label="Add photos"
    empty-state-title="No gallery photos yet"
    :empty-state-description="emptyStateDescription"
    empty-filtered-state-title="No photos in this view"
    :empty-filtered-state-description="emptyListDescription"
    @update:active-filter="showGalleryList"
    @load-more-photos="emit('loadMorePhotos')"
    @upload-photos="uploadPhotos"
    @delete-photo="deletePhoto"
    @toggle-public-visibility="togglePublicVisibility"
    @toggle-highlight="toggleHighlight"
    @toggle-hidden="toggleHidden"
  >
    <template
      v-if="canSearch && (galleryPhotoCount || saved)"
      #filters
    >
      <AppFilterButton
        :pressed="showMine"
        :count="matches?.length"
        :disabled="busy || isUploading"
        @click="search()"
      >
        <span class="inline-flex items-center gap-2">
          <AppIcon name="i-lucide-scan-face" />
          {{ saved ? 'Photos of me' : 'Find me in photos' }}
        </span>
      </AppFilterButton>
      <AppButton
        v-if="showMine && saved && !busy"
        color="neutral"
        variant="ghost"
        size="sm"
        icon="i-lucide-refresh-cw"
        @click="search()"
      >
        Search again
      </AppButton>
      <AppButton
        v-if="saved"
        size="sm"
        color="neutral"
        variant="ghost"
        class="sm:ml-auto"
        @click="forget"
      >
        Forget my face
      </AppButton>
    </template>
    <template
      v-if="showMine"
      #empty
    >
      <div
        v-if="busy"
        class="mx-auto max-w-md space-y-4 py-8 text-center"
      >
        <p role="status">
          {{ total ? `Checking photos on this device · ${progress} of ${total}` : 'Preparing your search…' }}
        </p>
        <AppMeter
          v-if="total"
          :value="progress"
          :max="total"
          aria-label="Photos checked"
        />
        <AppButton
          color="neutral"
          variant="outline"
          @click="close"
        >
          Stop search
        </AppButton>
      </div>
      <template v-else>
        <p
          v-if="searchError"
          class="text-center text-sm text-error"
          role="alert"
        >
          {{ searchError }}
        </p>
        <GallerySelfie
          v-if="!saved"
          @confirm="search"
          @cancel="close"
          @retry="searchError = ''"
        />
        <p
          v-else-if="matches"
          class="py-8 text-center text-sm text-muted"
          role="status"
        >
          No likely matches. Try another selfie or check again when more photos arrive.
        </p>
      </template>
    </template>
    <template #notice>
      <p
        v-if="showMine && matches && skipped"
        class="text-sm text-muted"
        role="status"
      >
        Couldn’t check {{ skipped }} of {{ total }} photos.
      </p>
      <AccountEventNextStepNotice
        v-if="!showMine && props.page?.mustFinishCheckInFlowToAddPhotos"
        title="Finish your next step to add photos"
        :next-step-href="props.nextStepHref"
      />
    </template>
  </EventGalleryPanel>
</template>
