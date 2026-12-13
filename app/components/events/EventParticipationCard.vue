<script setup lang="ts">
import type { EventParticipationRecord } from '~/domains/events/participation'

import EventStateBadge from '~/components/public/events/EventStateBadge.vue'
import {
  formatEventDateWithWeekday,
  formatEventLocation,
  formatEventTypeLabel,
  getEventDashboardTeamSizeMetaItems
} from '~/domains/events/presentation'
import {
  formatParticipationStatusLabel,
  getEventParticipationCertificateAction,
  getEventParticipationPrimaryAction,
  getParticipationStatusColor,
  showsEventStateBesideOwnStatus
} from '~/domains/events/participation'

const props = defineProps<{
  record: EventParticipationRecord
}>()

const primaryAction = computed(() => getEventParticipationPrimaryAction(props.record))
const { actor } = useAccountBootstrap()
const certificateAction = computed(() => {
  const staff = actor.value?.eventRoles.some(role => role.eventId === props.record.event.id && role.isStaff)
  return staff ? null : getEventParticipationCertificateAction(props.record)
})
const eventMetaItems = computed(() => [
  formatEventTypeLabel(props.record.event.eventType),
  formatEventDateWithWeekday(props.record.event.startsAt),
  formatEventLocation(props.record.event),
  ...getEventDashboardTeamSizeMetaItems(props.record.event)
])
// The card shows the person's own status. The state of the event stands beside it only when it
// tells the person something new.
const participationStatusLabel = computed(() => formatParticipationStatusLabel(props.record))
const participationStatusColor = computed(() => getParticipationStatusColor(props.record))
const showEventState = computed(() =>
  showsEventStateBesideOwnStatus(props.record.event.state, props.record.application?.status)
)
</script>

<template>
  <article
    :data-testid="`event-participation-${props.record.event.slug}`"
    class="!border !border-black/8 !bg-default/80 !shadow-none dark:!border-white/[0.08] dark:!bg-default/80 overflow-hidden rounded-xl"
  >
    <div class="space-y-5 p-6">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2">
          <h2 class="text-[24px] font-semibold tracking-[-0.02em] text-highlighted dark:text-white">
            {{ props.record.event.name }}
          </h2>
          <div class="flex flex-wrap items-center gap-3 text-[13px] text-neutral-500 dark:text-[#A3A3A3]">
            <span
              v-for="metaItem in eventMetaItems"
              :key="metaItem"
            >
              {{ metaItem }}
            </span>
          </div>
        </div>

        <EventStateBadge
          v-if="showEventState"
          :state="props.record.event.state"
          :registration-opens-at="props.record.event.registrationOpensAt"
          :registration-closes-at="props.record.event.registrationClosesAt"
        />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div class="flex flex-wrap items-center gap-2">
          <AppBadge
            :color="participationStatusColor"
            variant="soft"
            class="rounded-full px-3 py-1 font-semibold tracking-[0.16em] uppercase"
          >
            {{ participationStatusLabel }}
          </AppBadge>
        </div>

        <div class="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
          <AppButton
            :to="primaryAction.href"
            color="neutral"
            variant="solid"
            trailing-icon="i-lucide-arrow-up-right"
            class="w-full justify-center rounded-lg bg-black px-4 py-2 text-white hover:bg-black/90 hover:text-white sm:w-auto dark:bg-white dark:text-black dark:hover:bg-[#ECECEC]"
          >
            {{ primaryAction.label }}
          </AppButton>

          <AppButton
            v-if="certificateAction"
            :to="certificateAction.href"
            color="neutral"
            variant="outline"
            trailing-icon="i-lucide-award"
            :data-testid="`event-participation-certificate-${props.record.event.slug}`"
            class="w-full justify-center rounded-lg px-4 py-2 sm:w-auto"
          >
            {{ certificateAction.label }}
          </AppButton>
        </div>
      </div>
    </div>
  </article>
</template>
