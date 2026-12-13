<script setup lang="ts" generic="Field extends string">
import AccountEventDetailsDialog from '~/components/account/events/molecules/AccountEventDetailsDialog.vue'

const props = defineProps<{
  items: readonly {
    field: Field
    inputId?: string
    label: string
    checked: boolean
    error?: string
    document?: { id: string, version: number, content: string } | null
    documentName?: string
  }[]
  disabled?: boolean
}>()
const emit = defineEmits<{
  update: [field: Field, checked: boolean]
}>()

const completed = computed(() => props.items.filter(item => item.checked).length)
</script>

<template>
  <fieldset
    v-if="items.length"
    class="min-w-0"
  >
    <legend class="mb-2 w-full">
      <span class="flex items-center justify-between gap-2">
        <span class="text-sm font-semibold text-highlighted">
          {{ items.length === 1 ? 'Required confirmation' : 'Required confirmations' }}
        </span>
        <span
          role="status"
          class="shrink-0 text-xs text-toned tabular-nums"
        >{{ completed }} of {{ items.length }} complete</span>
      </span>
    </legend>
    <div class="divide-y divide-black/10 overflow-hidden rounded-xl border border-black/10 bg-white/90 dark:divide-white/10 dark:border-white/10 dark:bg-[#171717]/90">
      <div
        v-for="item in items"
        :key="item.document?.id ?? item.field"
        :data-registration-field="item.field"
        class="flex items-center focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary"
        :class="{ 'bg-error/5': item.error }"
      >
        <AppCheckbox
          :input-id="item.inputId"
          :model-value="item.checked"
          :label="item.label"
          :disabled="disabled"
          :error="item.error"
          required
          class="min-w-0 flex-1 cursor-pointer p-4 text-[15px] leading-6 text-highlighted sm:p-5 [&_input]:size-5 [&_input]:scroll-mt-24"
          @update:model-value="emit('update', item.field, $event)"
        />
        <AccountEventDetailsDialog
          v-if="item.document && item.documentName"
          :title="item.documentName"
          :summary="`Version ${item.document.version}`"
        >
          <template #trigger>
            <AppButton
              type="button"
              variant="ghost"
              color="neutral"
              :aria-label="`Read ${item.documentName}`"
              class="mr-1 h-11 shrink-0 underline underline-offset-4"
            >
              Read
            </AppButton>
          </template>
          <AppMarkdownRenderer
            :source="item.document.content"
            normalize-escaped-newlines
            tabindex="0"
            class="max-h-[calc(85dvh-8rem)] overflow-y-auto overscroll-contain pr-2"
          />
        </AccountEventDetailsDialog>
      </div>
    </div>
  </fieldset>
</template>
