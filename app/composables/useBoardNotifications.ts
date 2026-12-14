import { createSharedComposable, useEventListener, useIntervalFn, useLocalStorage, usePermission } from '@vueuse/core'
import type { BoardNotificationState } from '#shared/domains/events/board'

// The presence of an event means alerts are on. Its value is the participant's sound choice.
export const useBoardNotifications = createSharedComposable(() => {
  const { actor } = useAccountBootstrap()
  const supported = 'Notification' in window && 'serviceWorker' in navigator && 'locks' in navigator && 'permissions' in navigator
  const permission = usePermission('notifications')
  const granted = computed(() => supported && permission.value === 'granted')
  const userId = computed(() => actor.value?.hasAcceptedCurrentPlatformDocuments ? actor.value.platformUser.id : null)
  const choices = useLocalStorage<Record<string, boolean>>(
    () => `board-alerts:${userId.value}`, {}, { writeDefaults: false }
  )
  const active = computed(() => Boolean(userId.value && granted.value && Object.keys(choices.value).length))
  const toast = useToast()
  const feed = useApiResponse<{ userId: string, boards: BoardNotificationState[] }>(
    'board-notifications', '/api/account/board-notifications', { enabled: active, server: false }
  )

  // Background tabs can still alert while the site is open. The board itself polls only when visible.
  const timer = useIntervalFn(() => {
    if (!feed.pending.value) void feed.refresh()
  }, 7_000, { immediate: false })
  watch(active, (enabled) => {
    if (enabled) timer.resume()
    else {
      timer.pause()
      feed.clear()
    }
  }, { immediate: true })

  let audio: AudioContext | undefined
  function enableAudio() {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  }

  function chime() {
    if (!audio) return
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    const start = audio.currentTime
    tone.frequency.setValueAtTime(660, start)
    tone.frequency.setValueAtTime(880, start + 0.1)
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(0.08, start + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.5)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + 0.5)
  }

  // A new document must wait for a user gesture before it can play a saved sound choice.
  useEventListener(window, ['pointerdown', 'keydown'], () => {
    if (active.value && Object.values(choices.value).some(Boolean)) enableAudio()
  })
  onScopeDispose(() => {
    void audio?.close()
  })

  async function notify(board: BoardNotificationState, kind: 'answer' | 'announcement') {
    const owner = userId.value
    const registration = await navigator.serviceWorker.ready
    const key = `board-alert:${owner}:${board.eventId}:${kind}`
    // Several tabs may notice the same change. Only one should ring.
    await navigator.locks.request(key, async () => {
      if (!active.value || owner !== userId.value || !Object.hasOwn(choices.value, board.eventId)) return
      const time = board[kind]!
      if ((localStorage.getItem(key) ?? '') >= time) return
      await registration.showNotification(board.name, {
        body: kind === 'announcement' ? 'New announcement from the event team' : 'The event team answered your question',
        data: board.slug,
        tag: key,
        icon: '/android-chrome-192x192.png',
        silent: true
      })
      localStorage.setItem(key, time)
      if (choices.value[board.eventId]) chime()
    })
  }

  watch(feed.data, (current, previous) => {
    if (!current || current.userId !== userId.value) return
    for (const id of Object.keys(choices.value)) {
      if (!current.boards.some(board => board.eventId === id)) unsubscribe(id)
    }
    if (previous?.userId !== current.userId) return
    for (const board of current.boards) {
      if (!Object.hasOwn(choices.value, board.eventId)) continue
      const prior = previous.boards.find(item => item.eventId === board.eventId)
      if (!prior) continue
      for (const kind of ['announcement', 'answer'] as const) {
        if (board[kind] && board[kind] !== prior[kind]) void notify(board, kind).catch(reportError)
      }
    }
  })

  function reportError() {
    toast.add({ color: 'error', title: 'Could not show notifications. Check your browser settings.' })
  }

  async function subscribe(eventId: string) {
    const owner = userId.value
    try {
      if (await Notification.requestPermission() !== 'granted') {
        toast.add({ color: 'warning', title: 'Allow notifications in your browser settings to get event alerts.' })
        return
      }
      await navigator.serviceWorker.register('/board-notifications.js')
      if (userId.value === owner) choices.value = { ...choices.value, [eventId]: false }
    } catch {
      reportError()
    }
  }

  function unsubscribe(eventId: string) {
    const { [eventId]: _removed, ...others } = choices.value
    choices.value = others
  }

  function setSound(eventId: string, enabled: boolean) {
    choices.value[eventId] = enabled
    if (enabled) {
      enableAudio()
      chime()
    }
  }

  return { supported, granted, choices, subscribe, unsubscribe, setSound }
})
