<script setup lang="ts">
const modelValue = defineModel<boolean>({
  default: false
})

const props = defineProps<{
  inputId?: string
  label?: string
  disabled?: boolean
  required?: boolean
  error?: string
}>()
const id = useId()
</script>

<template>
  <label class="flex items-start gap-3 text-sm text-toned">
    <input
      :id="props.inputId"
      v-model="modelValue"
      type="checkbox"
      :disabled="props.disabled"
      :required="props.required"
      :aria-invalid="props.error ? true : undefined"
      :aria-labelledby="props.error ? id : undefined"
      :aria-describedby="props.error ? `${id}-error` : undefined"
      class="mt-0.5 size-4 shrink-0 rounded border-default text-primary accent-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
    >
    <span>
      <span :id="id"><slot>{{ props.label }}</slot></span>
      <span
        v-if="props.error"
        :id="`${id}-error`"
        role="alert"
        class="mt-1 block text-sm font-medium text-error"
      >{{ props.error }}</span>
    </span>
  </label>
</template>
