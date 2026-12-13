<script setup lang="ts">
import type { PlatformDocumentRecord } from '~/composables/useCurrentPlatformDocuments'

const props = defineProps<{
  privacyPolicy: PlatformDocumentRecord
  platformTerms: PlatformDocumentRecord
  attempted: boolean
  disabled: boolean
}>()
const privacy = defineModel<boolean>('privacy', { required: true })
const terms = defineModel<boolean>('terms', { required: true })

const documents = computed(() => [
  { title: 'Privacy Policy', document: props.privacyPolicy },
  { title: 'Platform Terms', document: props.platformTerms }
])
</script>

<template>
  <div class="grid gap-[clamp(1rem,2.8dvh,1.625rem)] min-[851px]:grid-cols-2 min-[851px]:gap-8">
    <section
      v-for="{ title, document } in documents"
      :key="document.id"
      class="min-w-0"
    >
      <div class="mb-2 flex items-center justify-between gap-3 min-[851px]:mx-1 min-[851px]:mb-4">
        <h2
          :id="document.documentType"
          class="text-[clamp(1.3125rem,6.1vw,1.5625rem)] leading-[1.2] font-semibold tracking-[-0.035em] text-highlighted min-[851px]:text-[clamp(1.5625rem,2.6vw,2.0625rem)]"
        >
          {{ title }}
        </h2>
        <span class="shrink-0 text-[15px] text-toned min-[851px]:text-[17px]">Version {{ document.version }}</span>
      </div>
      <AppMarkdownRenderer
        role="region"
        :aria-labelledby="document.documentType"
        tabindex="0"
        :source="document.content"
        normalize-escaped-newlines
        class="policy-reader overflow-y-auto overscroll-contain rounded-xl border border-black/20 bg-neutral-50 p-4 wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary min-[851px]:rounded-2xl min-[851px]:p-[clamp(1.25rem,2.3vw,1.875rem)] dark:border-white/30 dark:bg-[#111]"
      />
    </section>
  </div>

  <div class="mt-2 flex flex-col gap-2 min-[370px]:mt-4 min-[370px]:gap-5 min-[851px]:mt-8 min-[851px]:flex-row min-[851px]:items-center min-[851px]:justify-between">
    <fieldset class="min-w-0 min-[851px]:px-1">
      <legend class="sr-only">
        Required confirmations
      </legend>
      <AppCheckbox
        v-model="privacy"
        required
        class="policy-choice"
        label="I have read the Privacy Policy."
        :disabled="disabled"
        :error="attempted && !privacy ? 'Confirm you’ve read the Privacy Policy.' : undefined"
      />
      <AppCheckbox
        v-model="terms"
        required
        class="policy-choice"
        label="I agree to the Platform Terms."
        :disabled="disabled"
        :error="attempted && !terms ? 'Agree to the Platform Terms to continue.' : undefined"
      />
    </fieldset>
    <slot />
  </div>
</template>

<style scoped>
.policy-reader {
  height: clamp(7.5rem, calc(50dvh - 11.375rem), 21.5dvh);
  font-size: clamp(1rem, 4.2vw, 1.0625rem);
  line-height: 1.48;
  scrollbar-width: thin;
}

.policy-reader :deep(h2) {
  font-size: 1.22em;
}

.policy-choice {
  cursor: pointer;
  padding-block: 0.625rem;
  font-size: clamp(0.9375rem, 4.4vw, 1.125rem);
  line-height: 1.4;
  color: var(--text-highlighted);
}

.policy-choice :deep(input) {
  width: 1.375rem;
  height: 1.375rem;
  scroll-margin-block: 6rem;
}

@media (forced-colors: none) {
  .policy-choice :deep(input:not(:checked)) {
    appearance: none;
    border: 2px solid currentColor;
    border-radius: 0.3rem;
  }

  .policy-choice :deep(input[aria-invalid]) {
    border-color: var(--error);
  }

  .policy-choice :deep(input:focus-visible) {
    outline: 2px solid currentColor;
    outline-offset: 3px;
  }
}

@media (min-width: 851px) {
  .policy-reader {
    height: clamp(16rem, 49dvh, 29rem);
    font-size: 1.125rem;
  }

  .policy-choice {
    font-size: 1.1875rem;
    gap: 0.875rem;
  }

  .policy-choice :deep(input) {
    width: 1.5rem;
    height: 1.5rem;
  }
}
</style>
