<script setup lang="ts">
// One photo of the event gallery. The card is the picture, which opens in the photo viewer. Over the
// bottom of the picture stand the date, who added the photo and a download button. The people who
// manage the gallery also get the file name there, and one line of controls under the picture.
import type { EventPhotoRecord } from '#shared/domains/events/photos'

import { Switch as UiSwitch } from '~/components/ui/switch'
import { formatTimestamp } from '~/lib/date-formatting'

const props = withDefaults(defineProps<{
  photo: EventPhotoRecord
  /** Shows who added the photo. */
  showUploader?: boolean
  /** Shows the Hidden, Highlight and Public marks. */
  showCurationBadges?: boolean
  canManage?: boolean
  /** True while a change of any photo of the gallery runs. The controls are off then. */
  hasPendingMutation?: boolean
  /** True while this photo is being deleted. */
  isDeleting?: boolean
  /** True while this photo is being hidden or shown again. */
  isTogglingHidden?: boolean
}>(), {
  showUploader: false,
  showCurationBadges: false,
  canManage: false,
  hasPendingMutation: false,
  isDeleting: false,
  isTogglingHidden: false
})

const emit = defineEmits<{
  delete: []
  togglePublicVisibility: [value: boolean]
  toggleHighlight: [value: boolean]
  toggleHidden: [value: boolean]
}>()

// The preview of a photo can fail to load, for example when a visitor scrolls fast and the browser
// asks for very many previews at once. The card then asks again by itself: it waits, and shows the
// picture again, which makes the browser request it again. When the preview still fails after the
// last pause, the card shows "Try again" in place of the picture.
const pausesBeforeNextTryMs = [2000, 4000, 8000]
/** `pausing`: the card waits before it asks again. `failed`: every automatic try failed. */
const previewLoad = shallowRef<'loading' | 'pausing' | 'failed'>('loading')
const previewImage = useTemplateRef<HTMLImageElement>('previewImage')
let failedPreviewLoads = 0
let nextTryTimer: ReturnType<typeof setTimeout> | undefined

function onPreviewLoadFailed() {
  const pauseMs = pausesBeforeNextTryMs[failedPreviewLoads]
  failedPreviewLoads += 1

  if (pauseMs === undefined) {
    previewLoad.value = 'failed'
    return
  }

  previewLoad.value = 'pausing'
  // The random part of up to one second keeps many failed cards from asking again in the same moment.
  nextTryTimer = setTimeout(() => {
    previewLoad.value = 'loading'
  }, pauseMs + Math.random() * 1000)
}

function loadPreviewFromStart() {
  clearTimeout(nextTryTimer)
  failedPreviewLoads = 0
  previewLoad.value = 'loading'
}

// A change of the photo's visibility gives its preview a new address. A new address starts fresh.
watch(() => props.photo.previewUrl, loadPreviewFromStart)

// The public event page comes from the server with the picture already in it. Its preview can fail
// before this card listens for the failure, so the card looks once at the picture it starts with.
// A picture that finished loading without a width is one that failed.
onMounted(() => {
  if (previewImage.value?.complete && previewImage.value.naturalWidth === 0) {
    onPreviewLoadFailed()
  }
})

onBeforeUnmount(() => clearTimeout(nextTryTimer))

function formatPhotoTimestamp(value: string) {
  return formatTimestamp(value, 'Unknown upload time')
}

function publicVisibilitySwitchId(photoId: string) {
  return `event-gallery-public-visibility-${photoId}`
}

function highlightSwitchId(photoId: string) {
  return `event-gallery-highlight-${photoId}`
}
</script>

<template>
  <!-- `@container`: the caption below asks how wide this card is. -->
  <article
    class="group @container overflow-hidden rounded-2xl border border-black/8 bg-white/80 shadow-[0_18px_50px_-28px_rgba(15,23,42,0.35)] dark:border-white/[0.08] dark:bg-[#111111]"
  >
    <div class="relative">
      <a
        v-if="photo.originalUrl && photo.previewUrl && previewLoad !== 'failed'"
        :href="photo.originalUrl"
        :data-photoswipe-photo="photo.id"
        aria-label="Open photo"
        class="block"
      >
        <div
          class="overflow-hidden bg-black/[0.04] dark:bg-white/[0.04]"
          :style="{ aspectRatio: `${photo.width} / ${photo.height}` }"
        >
          <!-- While the card pauses before it asks again, the frame stays empty. -->
          <img
            v-if="previewLoad === 'loading'"
            ref="previewImage"
            :src="photo.previewUrl"
            alt="Event photo"
            loading="lazy"
            class="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
            :class="{ 'opacity-50': photo.isHidden }"
            @error="onPreviewLoadFailed"
          >
        </div>
      </a>
      <div
        v-else-if="previewLoad === 'failed'"
        class="flex flex-col items-center justify-center gap-3 bg-black/[0.04] p-4 text-center dark:bg-white/[0.04]"
        :style="{ aspectRatio: `${photo.width} / ${photo.height}` }"
      >
        <p class="text-sm text-muted">
          Photo did not load
        </p>
        <AppButton
          color="neutral"
          variant="solid"
          size="sm"
          @click="loadPreviewFromStart"
        >
          Try again
        </AppButton>
      </div>

      <!-- The marks of the photo. The people who manage the gallery read Highlight and Public from their switches. -->
      <div
        v-if="showCurationBadges"
        class="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2"
      >
        <AppBadge
          v-if="photo.isHidden"
          color="error"
          variant="solid"
          size="sm"
          class="rounded-full"
        >
          Hidden
        </AppBadge>
        <AppBadge
          v-if="photo.isHighlighted && !canManage"
          color="warning"
          variant="solid"
          size="sm"
          class="rounded-full"
        >
          Highlight
        </AppBadge>
        <AppBadge
          v-if="photo.isPubliclyVisible && !canManage"
          color="success"
          variant="solid"
          size="sm"
          class="rounded-full"
        >
          Public
        </AppBadge>
      </div>

      <!-- Clicks go through this layer to the picture. Only the download button takes them. -->
      <div class="pointer-events-none absolute inset-x-0 bottom-0">
        <!--
          The caption shows on hover and on keyboard focus. A screen without hover, like a phone, always shows it.
          A card narrower than 16rem has no room for it, for example one of two cards next to each other on a phone.
        -->
        <div
          class="hidden bg-gradient-to-t from-black/75 to-transparent pb-3 pl-3 pr-14 pt-10 text-white opacity-0 transition-opacity duration-200 group-focus-within:opacity-100 group-hover:opacity-100 @3xs:block [@media(hover:none)]:opacity-100"
        >
          <p
            v-if="canManage"
            class="truncate text-sm font-medium"
          >
            {{ photo.fileName ?? 'Gallery photo' }}
          </p>
          <p class="truncate text-xs text-white/85">
            {{ formatPhotoTimestamp(photo.createdAt) }}<template v-if="showUploader && photo.uploadedBy">
              · Added by {{ photo.uploadedBy.displayName }}
            </template>
          </p>
        </div>

        <AppImageDownload
          v-if="photo.originalUrl"
          :to="`${photo.originalUrl}&download=1`"
          file-stem="gallery-photo"
          icon="i-lucide-download"
          color="neutral"
          variant="solid"
          size="sm"
          class="pointer-events-auto absolute bottom-3 right-3 w-8 px-0"
          aria-label="Download photo"
        />
      </div>
    </div>

    <div
      v-if="canManage"
      class="flex items-center gap-4 px-3 py-2.5"
    >
      <!-- Highlights choose the photos of the event team for the curated view. Participant photos are always listed, so they have no highlight switch. -->
      <AppTooltip
        v-if="!photo.isParticipantUpload"
        text="Participants see highlighted photos first when they open the gallery."
      >
        <label
          :for="highlightSwitchId(photo.id)"
          class="flex items-center gap-2 text-sm font-medium text-highlighted dark:text-white"
        >
          <UiSwitch
            :id="highlightSwitchId(photo.id)"
            :model-value="photo.isHighlighted === true"
            :disabled="hasPendingMutation"
            @update:model-value="emit('toggleHighlight', Boolean($event))"
          />
          Highlight
        </label>
      </AppTooltip>

      <AppTooltip text="Everyone can see a public photo on the public page of the event.">
        <label
          :for="publicVisibilitySwitchId(photo.id)"
          class="flex items-center gap-2 text-sm font-medium text-highlighted dark:text-white"
        >
          <!-- A hidden photo cannot be on the public page. The event team shows it again first. -->
          <UiSwitch
            :id="publicVisibilitySwitchId(photo.id)"
            :model-value="photo.isPubliclyVisible"
            :disabled="hasPendingMutation || photo.isHidden === true"
            @update:model-value="emit('togglePublicVisibility', Boolean($event))"
          />
          Public
        </label>
      </AppTooltip>

      <div class="ml-auto flex items-center gap-1">
        <AppButton
          v-if="photo.isParticipantUpload"
          color="neutral"
          variant="outline"
          size="sm"
          :loading="isTogglingHidden"
          :disabled="hasPendingMutation"
          @click.prevent="emit('toggleHidden', !photo.isHidden)"
        >
          {{ photo.isHidden ? 'Show' : 'Hide' }}
        </AppButton>
        <AppButton
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          size="sm"
          class="w-8 px-0"
          aria-label="Delete photo"
          :loading="isDeleting"
          :disabled="hasPendingMutation"
          @click.prevent="emit('delete')"
        />
      </div>
    </div>
  </article>
</template>
