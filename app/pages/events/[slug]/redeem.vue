<script setup lang="ts">
import SimplifiedClaimReceipt from '~/components/account/events/molecules/SimplifiedClaimReceipt.vue'
import type { ClaimedGiveaway } from '#shared/domains/credits/simplified-giveaways'
import type { ApiDataResponse } from '~/lib/api'

import { normalizeApiError } from '~/lib/api'
import { useApiClient } from '~/composables/useApiClient'
import { useApiResponse } from '~/composables/useApiData'

type ClaimResult = {
  status: 'claimed'
  giveaways: ClaimedGiveaway[]
  redirectUrl: string | null
  claimedAt: string | null
}

type SimplifiedClaimState = ClaimResult & { eventName: string } | {
  status: 'ready'
  matched: boolean
  eventName: string
  lumaEmail: string | null
} | {
  status: 'unavailable'
  eventName: string
} | {
  status: 'closed'
  eventName: string
} | {
  status: 'sold_out'
  eventName: string
}

definePageMeta({
  middleware: [
    (to) => {
      // Keep the secret in this tab across sign-in, out of the login return URL.
      if (import.meta.client && to.hash.startsWith('#invite=')) {
        sessionStorage.setItem(`claim-invite:${to.params.slug}`, to.hash.slice(8))
        return navigateTo(to.path, { replace: true })
      }
    },
    'require-auth'
  ],
  layout: 'event-detail'
})

useHead({
  title: 'Event redemption',
  meta: [
    { name: 'robots', content: 'noindex, nofollow' },
    { name: 'referrer', content: 'no-referrer' }
  ]
})

const route = useRoute()
const slug = computed(() => String(route.params.slug ?? '').trim())
const apiFetch = useApiClient()

if (!slug.value) {
  throw createError({ statusCode: 404, statusMessage: 'Event not found.' })
}

const { data: claimState, error, status } = await useApiResponse<SimplifiedClaimState>(
  () => `simplified-claim:${slug.value}`,
  () => `/api/events/slug/${slug.value}/simplified-claim`
)
const lumaEmail = shallowRef('')
const invitationKey = computed(() => `claim-invite:${slug.value}`)
const invitation = shallowRef<string | null>(null)
const manual = shallowRef(false)
const isRedeeming = shallowRef(false)
const redeemError = shallowRef('')
const showEmailForm = computed(() => manual.value || (!invitation.value && claimState.value?.status === 'ready' && !claimState.value.matched))

function clearInvitation() {
  sessionStorage.removeItem(invitationKey.value)
  invitation.value = null
}

function enterEmail() {
  clearInvitation()
  redeemError.value = ''
  manual.value = true
}

watch(invitationKey, (key) => {
  invitation.value = sessionStorage.getItem(key)
  manual.value = false
  redeemError.value = ''
}, { immediate: true })

watch(claimState, (state) => {
  if (state?.status === 'ready') lumaEmail.value = state.lumaEmail ?? ''
  if (state?.status === 'claimed') {
    clearInvitation()
    if (state.redirectUrl) window.location.replace(state.redirectUrl)
  }
}, { immediate: true })

async function redeem() {
  const email = lumaEmail.value.trim()
  const currentClaim = claimState.value
  if ((!invitation.value && !email) || isRedeeming.value || currentClaim?.status !== 'ready') {
    return
  }

  isRedeeming.value = true
  redeemError.value = ''
  try {
    const response = await apiFetch<ApiDataResponse<ClaimResult>>(`/api/events/slug/${slug.value}/simplified-claim/actions/redeem`, {
      method: 'POST',
      body: invitation.value ? { invitation: invitation.value } : { lumaEmail: email }
    })
    claimState.value = { ...response.data, eventName: currentClaim.eventName }
  } catch (caught) {
    redeemError.value = normalizeApiError(caught).message
  } finally {
    isRedeeming.value = false
  }
}
</script>

<template>
  <main class="mx-auto flex min-h-[70vh] w-full max-w-xl items-center px-5 py-12 sm:px-8">
    <AppCard class="w-full">
      <template #header>
        <div class="space-y-1">
          <p class="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
            Event attendee
          </p>
          <h1 class="text-2xl font-semibold text-highlighted">
            {{ claimState?.eventName ?? 'Redeem your event credit' }}
          </h1>
        </div>
      </template>

      <div class="grid gap-5">
        <AppAlert
          v-if="error"
          color="error"
          variant="soft"
          title="Redemption unavailable"
          :description="normalizeApiError(error).message"
        />
        <div
          v-else-if="status === 'idle' || status === 'pending' || isRedeeming"
          class="grid justify-items-center gap-3 py-8 text-center"
        >
          <AppIcon
            name="i-lucide-loader-circle"
            class="size-7 animate-spin text-muted"
          />
          <p class="text-sm text-muted">
            Checking your attendee details…
          </p>
        </div>
        <AppAlert
          v-else-if="claimState?.status === 'sold_out'"
          color="warning"
          variant="soft"
          title="All credits have been claimed"
          description="There are no credits left for this event."
        />
        <AppAlert
          v-else-if="claimState?.status === 'closed'"
          color="warning"
          variant="soft"
          title="Redemption has closed"
          description="Credits can no longer be claimed for this event."
        />
        <AppAlert
          v-else-if="claimState?.status === 'unavailable'"
          color="warning"
          variant="soft"
          title="Redemption unavailable"
          description="This redemption page is not available right now."
        />
        <SimplifiedClaimReceipt
          v-else-if="claimState?.status === 'claimed'"
          :giveaways="claimState.giveaways"
        />
        <form
          v-else-if="claimState?.status === 'ready'"
          class="grid gap-4"
          @submit.prevent="redeem"
        >
          <p
            v-if="!showEmailForm"
            class="break-words text-sm text-toned"
          >
            {{ invitation ? 'Your personal invitation is ready.' : `You checked in with ${lumaEmail}.` }}
          </p>
          <div
            v-else
            class="space-y-1"
          >
            <h2 class="text-lg font-semibold text-highlighted">
              Confirm your Luma email
            </h2>
            <p class="text-sm text-muted">
              Use the email address you used to join this Meetup.
            </p>
          </div>
          <AppFormField
            v-if="showEmailForm"
            label="Luma email"
            name="luma-email"
          >
            <AppInput
              id="luma-email"
              v-model="lumaEmail"
              type="email"
              autocomplete="email"
              required
            />
          </AppFormField>
          <AppAlert
            v-if="redeemError"
            color="error"
            variant="soft"
            title="Could not continue"
            :description="redeemError"
          />
          <div class="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <AppButton
              v-if="!showEmailForm"
              type="button"
              color="neutral"
              variant="ghost"
              @click="enterEmail"
            >
              Use another Luma email
            </AppButton>
            <AppButton
              type="submit"
              color="primary"
              :loading="isRedeeming"
            >
              Claim credits
            </AppButton>
          </div>
        </form>
      </div>
    </AppCard>
  </main>
</template>
