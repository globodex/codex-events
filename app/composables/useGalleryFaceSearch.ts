import { useEventListener } from '@vueuse/core'
import { del, get, set } from 'idb-keyval'
import type { EventPhotoRecord } from '#shared/domains/events/photos'
import type { FaceCheck, FaceReply } from '~/domains/events/gallery-face.worker'
import { listAllPaginatedItems, type ApiListResponse } from '~/lib/api'
import { createAbortError, throwIfAborted } from '~/lib/request-cancellation'

// Other recognition models can also produce 128 numbers. Only SFace patterns are comparable.
type SavedFace = { sface: Float32Array }

function checkFace(worker: Worker, check: FaceCheck, signal: AbortSignal) {
  throwIfAborted(signal)
  return new Promise<FaceReply>((resolve, reject) => {
    const stop = () => reject(createAbortError())
    signal.addEventListener('abort', stop, { once: true })
    const fail = () => {
      signal.removeEventListener('abort', stop)
      reject(new Error('Face matching unavailable'))
    }
    worker.onmessage = ({ data }: MessageEvent<FaceReply>) => {
      if (data === 'failed') return fail()
      signal.removeEventListener('abort', stop)
      resolve(data)
    }
    worker.onerror = fail
    worker.postMessage(check)
  })
}

function selfieProblem(result: FaceReply) {
  if (result === 'many-faces') return 'There’s more than one face. Choose a photo of just you.'
  if (result === 'unreadable') return 'Couldn’t read this photo. Try a JPEG, PNG or WebP image.'
  return 'Couldn’t find a clear face. Try a well-lit photo looking at the camera.'
}

export function useGalleryFaceSearch(eventId: Ref<string>, enabled: Ref<boolean>) {
  const { actor } = useAccountBootstrap()
  const { authorizationGeneration, protectedKey } = useAuthorizationCache()
  const requests = useAbortableRequest()
  const owner = useProtectedRequestOwner()
  const api = useApiClient()
  const storageKey = computed(() => {
    const userId = actor.value?.platformUser?.id
    return enabled.value && userId && eventId.value ? ['gallery-face', userId, eventId.value] : null
  })
  const saved = ref(false)
  const needsNewSelfie = ref(false)
  const open = ref(false)
  const busy = ref(false)
  const progress = ref(0)
  const total = ref(0)
  const skipped = ref(0)
  const error = ref('')
  const matches = shallowRef<EventPhotoRecord[] | null>(null)
  const previews: string[] = []

  function close() {
    requests.abort('face-search')
    open.value = false
    busy.value = false
    error.value = ''
    matches.value = null
    for (const url of previews) URL.revokeObjectURL(url)
    previews.length = 0
  }

  watch([storageKey, authorizationGeneration], async ([key], _, onCleanup) => {
    close()
    saved.value = false
    needsNewSelfie.value = false
    if (!key) return
    let current = true
    onCleanup(() => {
      current = false
    })
    try {
      const face = await get<SavedFace>(key)
      if (!current || !face) return
      if (face.sface instanceof Float32Array) {
        saved.value = true
      } else {
        needsNewSelfie.value = true
        await del(key)
      }
    } catch {
      // The gallery remains usable when the browser blocks storage.
    }
  }, { immediate: true })
  useEventListener('pagehide', close)
  onScopeDispose(close)

  async function forget() {
    const key = storageKey.value
    if (!key) return
    close()
    try {
      await del(key)
      if (key === storageKey.value) saved.value = false
    } catch {
      if (key !== storageKey.value) return
      open.value = true
      error.value = 'Could not clear the saved face. Try again or clear site data in this browser.'
    }
  }

  function read<T>(url: string, signal: AbortSignal, responseType: 'json' | 'blob') {
    // Each search is an explicit refresh. Only ordinary protected gallery reads enter the owner.
    return owner.execute(protectedKey(url).value, signal,
      ownerSignal => api<T>(url, { signal: ownerSignal, responseType }), { force: true })
  }

  async function scan(check: (input: FaceCheck) => Promise<FaceReply>, reference: Float32Array, signal: AbortSignal) {
    const path = `/api/events/${eventId.value}/photos`
    const photos = await listAllPaginatedItems<EventPhotoRecord>(
      (page, size) => read<ApiListResponse<EventPhotoRecord>>(`${path}?page=${page}&page_size=${size}`, signal, 'json'),
      100, signal
    )
    throwIfAborted(signal)
    const visible = photos.filter(photo => !photo.isHidden)
    total.value = visible.length
    const found: EventPhotoRecord[] = []
    for (const photo of visible) {
      throwIfAborted(signal)
      const image = photo.previewUrl && await read<Blob>(photo.previewUrl, signal, 'blob').catch((err) => {
        if (signal.aborted || err.status === 401 || err.status === 403) throw err
        return null
      })
      const result = image ? await check({ image, reference }) : 'unreadable'
      throwIfAborted(signal)
      if (result === 'unreadable') skipped.value++
      if (result === true && image) {
        // Display the bytes we already read. A second request for just the matches would reveal them.
        const previewUrl = URL.createObjectURL(image)
        previews.push(previewUrl)
        found.push({ ...photo, previewUrl })
      }
      progress.value++
    }
    if (skipped.value && skipped.value === total.value) {
      error.value = 'Couldn’t open any photo previews. Try searching again.'
      return
    }
    matches.value = found
  }

  async function search(image?: Blob) {
    const key = storageKey.value
    if (!key || busy.value) return
    close()
    open.value = true
    if (!image && !saved.value) return

    busy.value = true
    progress.value = total.value = skipped.value = 0
    const signal = requests.createSignal('face-search')
    let worker: Worker | undefined
    try {
      const check = (input: FaceCheck) => {
        worker ??= new Worker(new URL('../domains/events/gallery-face.worker.ts', import.meta.url), { type: 'module' })
        return checkFace(worker, input, signal)
      }
      let reference: Float32Array | undefined
      if (image) {
        const result = await check({ image })
        image = undefined
        throwIfAborted(signal)
        if (!(result instanceof Float32Array)) {
          error.value = selfieProblem(result)
          return
        }
        reference = result
        await set(key, { sface: reference } satisfies SavedFace)
      } else {
        reference = (await get<SavedFace>(key))?.sface
      }
      if (key === storageKey.value) {
        saved.value = Boolean(reference)
        needsNewSelfie.value = false
      }
      throwIfAborted(signal)
      if (reference) await scan(check, reference, signal)
    } catch {
      if (!signal.aborted) {
        error.value = 'Couldn’t search this gallery. Check your connection and browser storage, then try again.'
      }
    } finally {
      worker?.terminate()
      if (!signal.aborted) busy.value = false
    }
  }

  return { saved, needsNewSelfie, open, busy, progress, total, skipped, error, matches, search, close, forget }
}
