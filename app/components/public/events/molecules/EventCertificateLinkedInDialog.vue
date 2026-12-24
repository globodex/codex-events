<script setup lang="ts">
import AccountEventDetailsDialog from '~/components/account/events/molecules/AccountEventDetailsDialog.vue'

// Leads people to a LinkedIn post that shows their certificate. The default slot is the button that opens the popup.
// After someone adds a certificate to their profile, LinkedIn suggests a post with a generic picture.
// We cannot change that post, so step 1 shows people that they should skip it.
defineProps<{
  addToProfileUrl: string
  sharePostUrl: string
  /** The picture that LinkedIn shows in the post of step 2. */
  certificateImageUrl: string
}>()

// True after a click on "Add to profile". LinkedIn does not tell us whether the person saved the certificate.
const hasOpenedProfileForm = shallowRef(false)
</script>

<template>
  <AccountEventDetailsDialog title="Show it on LinkedIn">
    <template #trigger>
      <slot />
    </template>

    <ol class="grid gap-5 lg:grid-cols-2 lg:gap-8">
      <li class="flex flex-col gap-3">
        <h3 class="flex items-center gap-2.5 text-sm font-semibold text-highlighted">
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-full border"
            :class="hasOpenedProfileForm ? 'border-success bg-success text-white' : 'border-black/25 dark:border-white/25'"
          >
            <AppIcon
              v-if="hasOpenedProfileForm"
              name="i-lucide-check"
              class="size-4"
            />
            <template v-else>1</template>
          </span>
          Add it to your profile
        </h3>

        <!-- Our own drawing of the post that LinkedIn suggests. The text below says the same for screen readers. -->
        <div
          aria-hidden="true"
          class="relative rounded-xl border border-black/10 bg-black/5 p-2.5 dark:border-white/10 dark:bg-white/5"
        >
          <span class="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-error text-white">
            <AppIcon
              name="i-lucide-x"
              class="size-3.5"
            />
          </span>
          <div class="relative h-16 overflow-hidden rounded-md bg-[#cbc3b7] lg:h-32">
            <span class="absolute top-[14%] left-[43%] h-1/5 w-[15%] rounded-[50%] bg-[#939bbb]" />
            <span class="absolute top-[33%] left-[46%] h-1/5 w-[15%] rounded-[50%] bg-[#939bbb]" />
            <span class="absolute bottom-[12%] left-[14%] h-1/4 w-[72%] bg-[#5b6f67] [clip-path:polygon(18%_0,82%_0,100%_100%,0_100%)]" />
          </div>
          <div class="mt-3 flex items-center justify-end gap-3 text-xs font-semibold">
            <span class="rounded-full border border-current px-4 py-1 text-highlighted outline-3 outline-offset-2 outline-warning">Skip</span>
            <span class="rounded-full bg-accented px-4 py-1 text-muted opacity-60">Next</span>
          </div>
        </div>

        <p class="rounded-lg bg-warning/10 px-3 py-2 text-sm text-highlighted">
          <strong>Choose “Skip”</strong> when LinkedIn suggests this post. It does not show your certificate.
        </p>

        <AppButton
          :to="addToProfileUrl"
          external
          target="_blank"
          rel="noopener noreferrer"
          :color="hasOpenedProfileForm ? 'neutral' : 'primary'"
          class="mt-auto w-full"
          @click="hasOpenedProfileForm = true"
        >
          Add to profile
        </AppButton>
      </li>

      <li class="flex flex-col gap-3 border-t border-black/10 pt-5 dark:border-white/10 lg:border-t-0 lg:pt-0">
        <h3 class="flex items-center gap-2.5 text-sm font-semibold text-highlighted">
          <span class="flex size-7 shrink-0 items-center justify-center rounded-full border border-black/25 dark:border-white/25">2</span>
          Share a post with your certificate
        </h3>

        <div class="relative rounded-xl border border-black/10 bg-black/5 p-2.5 dark:border-white/10 dark:bg-white/5">
          <span
            aria-hidden="true"
            class="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-success text-white"
          >
            <AppIcon
              name="i-lucide-check"
              class="size-3.5"
            />
          </span>
          <img
            :src="certificateImageUrl"
            alt="Your certificate as the picture of the post"
            width="1200"
            height="630"
            class="h-auto w-full rounded-md bg-accented"
          >
        </div>

        <AppButton
          :to="sharePostUrl"
          external
          target="_blank"
          rel="noopener noreferrer"
          :color="hasOpenedProfileForm ? 'primary' : 'neutral'"
          class="mt-auto w-full"
        >
          Share as a post
        </AppButton>
      </li>
    </ol>
  </AccountEventDetailsDialog>
</template>
