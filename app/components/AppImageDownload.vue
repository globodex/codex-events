<script setup lang="ts">
import { useObjectUrl } from '@vueuse/core'
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ to: string, fileStem: string }>()
const api = useApiClient()
const toast = useToast()
const owner = useProtectedRequestOwner()
const { protectedKey } = useAuthorizationCache()
const key = protectedKey(() => props.to)
const requests = useAbortableRequest()
const loading = shallowRef(false)
const image = shallowRef<File>()
const imageUrl = useObjectUrl(image)

function close() {
  requests.abort('download')
  loading.value = false
  image.value = undefined
}

watch(key, close)

function canShare(file: File) {
  return navigator.canShare?.({ files: [file] })
}

async function share(file: File) {
  try {
    // Sharing just the file lets iOS offer Save Image.
    await navigator.share({ files: [file] })
    if (image.value === file) close()
    return true
  } catch {
    // Dismissing the sheet also leaves a way to save by pressing the image.
    return false
  }
}

async function download(event: MouseEvent) {
  if (!navigator.userAgent.includes('iPhone') || event.metaKey || event.ctrlKey) return
  event.preventDefault()
  const signal = requests.createSignal('download')
  const requestKey = key.value
  const url = props.to
  loading.value = true
  try {
    const blob = await owner.execute(requestKey, signal,
      ownerSignal => api<Blob>(url, { signal: ownerSignal, responseType: 'blob' }), { force: true })
    if (signal.aborted) return
    // The full file belongs only to this tap. Do not retain it in the request cache.
    owner.invalidate(requestKey)
    if (blob.type !== 'image/png' && blob.type !== 'image/jpeg') throw new Error('Expected an image')
    const extension = blob.type === 'image/png' ? 'png' : 'jpg'
    const file = new File([blob], `${props.fileStem}.${extension}`, { type: blob.type })
    loading.value = false
    // A long download can outlast the tap that authorizes the share sheet.
    const canOpenMenu = navigator.userActivation?.isActive !== false && canShare(file)
    if (canOpenMenu && await share(file)) return
    if (!signal.aborted) image.value = file
  } catch (error) {
    if (signal.aborted) return
    loading.value = false
    if (requests.isAborted(error)) return
    toast.add({ title: 'Unable to load the image. Try again.', color: 'error' })
  }
}
</script>

<template>
  <AppButton
    v-bind="$attrs"
    :to="to"
    external
    :loading="loading"
    @click="download"
  >
    <slot />
  </AppButton>

  <DialogRoot
    v-if="image"
    default-open
    @update:open="close"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
      <DialogContent
        class="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2
          overflow-y-auto rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg"
      >
        <div class="flex items-center justify-between">
          <DialogTitle class="font-semibold">
            Save to Photos
          </DialogTitle>
          <DialogClose as-child>
            <AppButton
              aria-label="Close"
              icon="i-lucide-x"
              variant="ghost"
              color="neutral"
              size="sm"
            />
          </DialogClose>
        </div>
        <DialogDescription class="mt-1 mb-4 text-sm text-muted">
          Hold the image and tap Save to Photos.
        </DialogDescription>
        <img
          :src="imageUrl"
          alt="Full-size image"
          class="max-h-[55dvh] w-full rounded-lg object-contain"
        >
        <AppButton
          v-if="canShare(image)"
          class="mt-4 w-full"
          icon="i-lucide-share"
          label="Share"
          @click="share(image)"
        />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
