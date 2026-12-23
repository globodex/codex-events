<script setup lang="ts">
// Shows how far the running upload to the gallery is.
import { eventGalleryUploadMaxFilesPerRequest, type EventGalleryUploadProgress } from '~/domains/events/gallery'

const props = defineProps<{
  progress: EventGalleryUploadProgress
}>()

const label = computed(() => props.progress.totalCount === 1 ? 'Uploading 1 photo' : `Uploading ${props.progress.totalCount} photos`)
const percent = computed(() => Math.round(props.progress.uploadedCount / props.progress.totalCount * 100))
// The progress grows after each request. An upload that fits into one request would show an empty
// bar until it is done, so it has no bar.
const hasSeveralRequests = computed(() => props.progress.totalCount > eventGalleryUploadMaxFilesPerRequest)
</script>

<template>
  <div class="space-y-2.5">
    <!-- Without a bar the line is only as wide as its text, so the drop zone can center it. -->
    <div
      class="items-center gap-2 text-sm"
      :class="hasSeveralRequests ? 'flex' : 'inline-flex'"
    >
      <span class="size-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
      <p class="font-medium text-highlighted">
        {{ label }}
      </p>
      <p
        v-if="hasSeveralRequests"
        class="ml-auto tabular-nums text-muted"
      >
        {{ percent }}%
      </p>
    </div>
    <AppMeter
      v-if="hasSeveralRequests"
      :value="progress.uploadedCount"
      :max="progress.totalCount"
      aria-label="Photos uploaded"
      tone="success"
      size="sm"
    />
  </div>
</template>
