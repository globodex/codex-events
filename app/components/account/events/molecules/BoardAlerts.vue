<script setup lang="ts">
const props = defineProps<{ eventId: string }>()
const { supported, granted, choices, subscribe, unsubscribe, setSound } = useBoardNotifications()
const subscribed = computed(() => granted.value && choices.value[props.eventId] !== undefined)
const sound = computed(() => choices.value[props.eventId] === true)
const requesting = shallowRef(false)

async function toggleAlerts() {
  if (subscribed.value) return unsubscribe(props.eventId)
  requesting.value = true
  await subscribe(props.eventId)
  requesting.value = false
}
</script>

<template>
  <div
    v-if="supported"
    class="flex flex-wrap items-center gap-2"
  >
    <AppTooltip :text="subscribed ? 'Stop notifications for this event' : 'Get announcements and answers to your questions while this site is open'">
      <AppButton
        color="neutral"
        variant="outline"
        class="border-emerald-900/15 bg-white dark:border-emerald-200/20 dark:bg-[#181818]"
        size="sm"
        :icon="subscribed ? 'i-lucide-bell-ring' : 'i-lucide-bell'"
        :aria-pressed="subscribed"
        :loading="requesting"
        @click="toggleAlerts"
      >
        <span :class="{ 'max-sm:sr-only': subscribed }">{{ subscribed ? 'Notifications on' : 'Notify me' }}</span>
      </AppButton>
    </AppTooltip>
    <AppButton
      v-if="subscribed"
      variant="ghost"
      color="neutral"
      size="sm"
      :aria-pressed="sound"
      :icon="sound ? 'i-lucide-volume-2' : 'i-lucide-volume-x'"
      :label="sound ? 'Sound on' : 'Sound off'"
      @click="setSound(eventId, !sound)"
    />
  </div>
  <p
    v-else
    class="text-sm text-muted"
  >
    This browser doesn’t support notifications.
  </p>
</template>
