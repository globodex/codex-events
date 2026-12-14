<script setup lang="ts">
import { boardTextLimit, type BoardPost } from '#shared/domains/events/board'

defineProps<{ kind: BoardPost['kind'], saving: boolean, error: string }>()
const emit = defineEmits<{ submit: [body: string, answer: string], cancel: [] }>()
const labels = {
  announcement: ['Announcement', 'Post announcement'],
  qa: ['Question', 'Publish Q&A'],
  question: ['Question for the event team', 'Post question'],
  answer: ['Your answer', 'Post answer']
}
const text = shallowRef('')
const answer = shallowRef('')
const id = useId()
</script>

<template>
  <form
    class="space-y-2 pt-4"
    @submit.prevent="emit('submit', text.trim(), answer.trim())"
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
      :rows="kind === 'qa' ? 1 : 3"
      :maxlength="boardTextLimit"
      :disabled="saving"
      autofocus
      required
    />
    <template v-if="kind === 'qa'">
      <label
        :for="`${id}-answer`"
        class="block pt-1 text-sm font-medium text-highlighted"
      >Answer</label>
      <AppTextarea
        :id="`${id}-answer`"
        v-model="answer"
        :rows="3"
        :maxlength="boardTextLimit"
        :disabled="saving"
        required
      />
    </template>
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
    <div class="flex flex-wrap items-center justify-end gap-2">
      <span
        v-if="kind !== 'qa'"
        class="mr-auto text-xs tabular-nums text-muted"
      >{{ text.length }} / {{ boardTextLimit }}</span>
      <AppButton
        variant="ghost"
        color="neutral"
        size="sm"
        label="Cancel"
        :disabled="saving"
        @click="emit('cancel')"
      />
      <AppButton
        type="submit"
        size="sm"
        icon="i-lucide-arrow-up"
        :label="labels[kind][1]"
        :disabled="!text.trim() || (kind === 'qa' && !answer.trim())"
        :loading="saving"
      />
    </div>
  </form>
</template>
