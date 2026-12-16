<script setup lang="ts">
import { useEventListener } from '@vueuse/core'

defineProps<{ needsNewSelfie: boolean }>()
const emit = defineEmits<{ confirm: [image: Blob], cancel: [], retry: [] }>()
const setup = useTemplateRef<HTMLElement>('setup')
const picker = useTemplateRef<HTMLInputElement>('picker')
const video = useTemplateRef<HTMLVideoElement>('video')
const stream = shallowRef<MediaStream>()
const image = shallowRef<Blob>()
const preview = ref('')
const error = ref('')
const opening = ref<symbol>()
const ready = ref(false)

function reset() {
  opening.value = undefined
  ready.value = false
  stream.value?.getTracks().forEach(track => track.stop())
  stream.value = undefined
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = ''
  image.value = undefined
  error.value = ''
}

watchPostEffect(() => {
  if (stream.value || preview.value) setup.value?.scrollIntoView({ block: 'nearest' })
})
onBeforeUnmount(reset)
useEventListener(document, 'visibilitychange', () => {
  if (document.hidden && (opening.value || stream.value)) reset()
})

async function startCamera() {
  reset()
  emit('retry')
  const request = Symbol()
  opening.value = request
  try {
    const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
    if (opening.value !== request) {
      camera.getTracks().forEach(track => track.stop())
      return
    }
    stream.value = camera
    await nextTick()
    if (video.value) video.value.srcObject = camera
  } catch {
    if (opening.value === request) error.value = 'Can’t open the camera. Allow camera access or choose a photo instead.'
  } finally {
    if (opening.value === request) opening.value = undefined
  }
}

function showPreview(blob: Blob | null) {
  reset()
  emit('retry')
  if (!blob) {
    error.value = 'Couldn’t read this photo. Try a JPEG, PNG or WebP image.'
    return
  }
  image.value = blob
  preview.value = URL.createObjectURL(blob)
}

function chooseFile() {
  const input = picker.value!
  const file = input.files?.[0]
  input.value = ''
  if (file) showPreview(['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ? file : null)
}

function capture() {
  const camera = video.value!
  const canvas = document.createElement('canvas')
  // Keep the centered square shown by the camera preview.
  const side = Math.min(camera.videoWidth, camera.videoHeight)
  canvas.width = canvas.height = Math.min(720, side)
  canvas.getContext('2d')!.drawImage(camera, (camera.videoWidth - side) / 2, (camera.videoHeight - side) / 2,
    side, side, 0, 0, canvas.width, canvas.height)
  canvas.toBlob((blob) => {
    if (video.value === camera) showPreview(blob)
  }, 'image/jpeg', 0.94)
}
</script>

<template>
  <div
    ref="setup"
    class="mx-auto flex max-w-lg flex-col items-center gap-4 py-6 text-center"
  >
    <video
      v-if="stream"
      ref="video"
      autoplay
      muted
      playsinline
      class="aspect-square w-56 -scale-x-100 rounded-full object-cover"
      aria-label="Selfie camera"
      @canplay="ready = true"
    />
    <img
      v-else-if="preview"
      :src="preview"
      alt="Your selected selfie"
      class="max-h-44 max-w-full rounded-xl object-contain"
      @error="showPreview(null)"
    >
    <AppIcon
      v-else
      name="i-lucide-scan-face"
      class="size-10 text-[40px] text-toned"
    />
    <h3 class="text-lg font-semibold text-highlighted">
      <template v-if="stream">
        Center your face in the circle
      </template>
      <template v-else-if="image">
        Use this photo to find yourself?
      </template>
      <template v-else-if="needsNewSelfie">
        Take or choose a new selfie to use the updated search
      </template>
      <template v-else>
        Take a selfie or choose a photo of just you
      </template>
    </h3>
    <p class="max-w-sm text-sm text-muted">
      Use only your own photo. This browser compares your face with faces in the event photos.
      Your selfie and matches stay on this device. Your face pattern stays here for this account and event
      until you choose “Forget my face” or clear site data, even after you sign out.
    </p>
    <p
      v-if="error"
      class="text-sm text-error"
      role="alert"
    >
      {{ error }}
    </p>
    <input
      ref="picker"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      class="hidden"
      aria-label="Choose a selfie"
      @change="chooseFile"
    >
    <div class="flex flex-wrap justify-center gap-2">
      <template v-if="image">
        <AppButton
          color="primary"
          icon="i-lucide-scan-face"
          @click="emit('confirm', image)"
        >
          Save and search
        </AppButton>
        <AppButton
          color="neutral"
          variant="outline"
          @click="reset"
        >
          Start over
        </AppButton>
      </template>
      <AppButton
        v-else-if="stream"
        icon="i-lucide-camera"
        :disabled="!ready"
        @click="capture"
      >
        Take selfie
      </AppButton>
      <template v-else>
        <AppButton
          icon="i-lucide-camera"
          :loading="Boolean(opening)"
          @click="startCamera"
        >
          Use camera
        </AppButton>
        <AppButton
          icon="i-lucide-image"
          color="neutral"
          variant="outline"
          @click="picker?.click()"
        >
          Choose photo
        </AppButton>
      </template>
      <AppButton
        color="neutral"
        variant="ghost"
        @click="emit('cancel')"
      >
        Cancel
      </AppButton>
    </div>
  </div>
</template>
