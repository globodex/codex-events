<script setup lang="ts">
import { boardTextLimit, type BoardPost } from '#shared/domains/events/board'

defineProps<{ kind: BoardPost['kind'], saving: boolean, error: string }>()
const emit = defineEmits<{ submit: [body: string], cancel: [] }>()
const labels = {
  announcement: ['Announcement', 'Post announcement'],
  question: ['Question for the event team', 'Post question'],
  answer: ['Your answer', 'Post answer']
}
const text = shallowRef('')
const id = useId()
</script>

<template>
  <form
    class="space-y-2 py-4"
    @submit.prevent="emit('submit', text.trim())"
  >
    <label
      :for="id"
      class="block text-sm font-medium text-highlighted"
    >
      {{ labels[kind][0] }}
    </label>
    <AppTextarea
      :id="id"
      v-model="text"
      :rows="3"
      :maxlength="boardTextLimit"
      :disabled="saving"
      autofocus
      required
    />
    <p
      v-if="kind === 'question'"
      class="text-xs text-muted"
    >
      Everyone on this board can read your question. Your name stays private.
    </p>
    <AppAlert
      v-if="error"
      color="error"
      :description="error"
    />
    <div class="flex flex-wrap items-center gap-2">
      <AppButton
        type="submit"
        size="sm"
        icon="i-lucide-arrow-up"
        :label="labels[kind][1]"
        :disabled="!text.trim()"
        :loading="saving"
      />
      <AppButton
        variant="ghost"
        color="neutral"
        size="sm"
        label="Cancel"
        :disabled="saving"
        @click="emit('cancel')"
      />
      <span class="ml-auto text-xs tabular-nums text-muted">{{ text.length }} / {{ boardTextLimit }}</span>
    </div>
  </form>
</template>
