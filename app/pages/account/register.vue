<script setup lang="ts">
import type { ApiErrorShape } from '~/lib/api'
import type { AccountRegistrationCompletedTransition } from '~/domains/accounts/registration'

import { normalizeApiError } from '~/lib/api'
import {
  getAccountRegistrationMissingDocumentsCopy,
  getAccountRegistrationSubmitErrorMessage,
  getAccountRegistrationIntro,
  getUnverifiedIdentityEmailMessage,
  identityEmailVerificationResentMessage,
  missingIdentityEmailMessage,
  resolveAccountRegistrationCompletedTransition
} from '~/domains/accounts/registration'
import { accountDashboardHref, normalizeAuthReturnTo } from '#shared/domains/accounts/auth-navigation'
import { useApiClient } from '~/composables/useApiClient'

definePageMeta({
  middleware: ['require-auth']
})

const route = useRoute()
const apiFetch = useApiClient()
const returnTo = computed(() => normalizeAuthReturnTo(
  typeof route.query.returnTo === 'string' ? route.query.returnTo : null,
  accountDashboardHref
))
const { actor, status, refresh, error: sessionError } = useAccountBootstrap()
const {
  emailToConfirm,
  originalMethod,
  checkingAccount,
  refreshAccount,
  confirmationRequired: identityEmailUnverified,
  checking: checkingEmailConfirmation,
  checkError: emailConfirmationError,
  checkConfirmation,
  clearConfirmation,
  resendState: identityEmailVerificationState,
  resendConfirmation
} = useAccountRegistrationEmail(actor)
const {
  privacyPolicyDocument,
  platformTermsDocument,
  status: documentsStatus,
  error: documentsError
} = useCurrentPlatformDocuments()

const platformLegalSettingsHref = '/account/platform-settings?tab=legal'
const privacyAccepted = ref(false)
const termsAccepted = ref(false)
const submitAttempted = ref(false)
const registrationCompletedTransition = ref<AccountRegistrationCompletedTransition | null>(null)
const submitState = reactive({
  pending: false,
  error: ''
})
const linkingError = computed<ApiErrorShape | null>(() => {
  const errorCode = typeof route.query.linkingError === 'string'
    ? route.query.linkingError.trim()
    : ''

  if (!errorCode) {
    return null
  }

  const messages: Record<string, string> = {
    expired: 'Your account-linking session expired. Try signing in to your existing account again.',
    invalid: 'The account-linking session could not be verified. Try signing in to your existing account again.',
    login_failed: 'We could not complete the sign-in to your existing account. Try again.',
    mismatch: 'The sign-in did not match. Try again with the accounts you used to register.',
    failed: 'Your sign-in methods could not be linked. Try again.',
    retry: 'Your sign-ins were confirmed. Continue to finish opening your account.'
  }

  return {
    code: errorCode,
    message: messages[errorCode] ?? 'The login method could not be linked right now. Try again.'
  }
})

const platformDocumentsUnavailable = computed(() =>
  documentsStatus.value === 'success' && (!privacyPolicyDocument.value || !platformTermsDocument.value)
)
const canOpenLegalSettingsForSetup = computed(() =>
  actor.value?.kind === 'platform_user' && actor.value.isPlatformAdmin
)
const canCreateFirstPlatformAdminSetupAccount = computed(() =>
  actor.value?.kind === 'authenticated_identity'
  && actor.value.canCreateFirstPlatformAdminSetupAccount
)
const missingDocumentsCopy = computed(() => getAccountRegistrationMissingDocumentsCopy({
  canCreateFirstPlatformAdminSetupAccount: canCreateFirstPlatformAdminSetupAccount.value,
  canOpenLegalSettingsForSetup: canOpenLegalSettingsForSetup.value
}))
const canSubmitMissingDocumentsFlow = computed(() =>
  canCreateFirstPlatformAdminSetupAccount.value || canOpenLegalSettingsForSetup.value
)
const isReadyToSubmit = computed(() =>
  !platformDocumentsUnavailable.value
  && privacyAccepted.value
  && termsAccepted.value
)
const missingConsentDocuments = computed(() => [
  ...(!privacyAccepted.value ? ['Privacy Policy'] : []),
  ...(!termsAccepted.value ? ['Platform Terms'] : [])
])
const isSubmitLocked = computed(() =>
  submitState.pending || Boolean(registrationCompletedTransition.value)
)
const retryingLink = computed(() => actor.value?.kind === 'authenticated_identity' && linkingError.value?.code === 'retry')
const accountRegistrationIntro = computed(() => {
  if (originalMethod.value || retryingLink.value) {
    return {
      title: 'Continue to your existing account',
      description: linkingError.value?.message ?? `You used ${originalMethod.value} for this account. You can also link both sign-in methods by confirming each one.`
    }
  }
  return actor.value && platformDocumentsUnavailable.value ? missingDocumentsCopy.value.intro : getAccountRegistrationIntro()
})
const identityEmailUnavailable = computed(() =>
  actor.value?.kind === 'authenticated_identity'
  && !actor.value.sessionUser.email?.trim()
)
const accountRegistrationBlocked = computed(() =>
  identityEmailUnavailable.value || identityEmailUnverified.value
)

if (
  status.value === 'success'
  && actor.value?.kind === 'platform_user'
  && actor.value.hasAcceptedCurrentPlatformDocuments
) {
  await navigateTo(returnTo.value, { replace: true })
}

async function submitInitialPlatformSetupAccount() {
  if (canOpenLegalSettingsForSetup.value) {
    await navigateTo(platformLegalSettingsHref)
    return
  }

  if (
    actor.value?.kind !== 'authenticated_identity'
    || !canCreateFirstPlatformAdminSetupAccount.value
  ) {
    return
  }

  if (identityEmailUnavailable.value) {
    submitState.error = missingIdentityEmailMessage
    return
  }

  if (identityEmailUnverified.value) {
    return
  }

  registrationCompletedTransition.value = null
  submitState.pending = true

  try {
    await apiFetch('/api/account/registration', {
      method: 'POST',
      body: {
        returnTo: platformLegalSettingsHref
      }
    })
  } catch (error) {
    const apiError = normalizeApiError(error)

    if (apiError.code === 'platform_account_sign_in_required') await refreshAccount()
    if (apiError.code === 'identity_email_unverified') {
      clearConfirmation()
    }
    submitState.error = getAccountRegistrationSubmitErrorMessage(apiError)
    submitState.pending = false
    return
  }

  const nextTransition = resolveAccountRegistrationCompletedTransition(platformLegalSettingsHref)

  registrationCompletedTransition.value = nextTransition
  submitState.pending = false
  await nextTick()

  try {
    await refresh()
    await navigateTo(nextTransition.to, { replace: true })
  } catch {
    // Keep the completed handoff visible if navigation fails after account creation.
  }
}

async function submitPlatformConsent() {
  submitAttempted.value = true
  registrationCompletedTransition.value = null
  submitState.error = ''

  if (platformDocumentsUnavailable.value) {
    await submitInitialPlatformSetupAccount()
    return
  }

  if (!isReadyToSubmit.value || !privacyPolicyDocument.value || !platformTermsDocument.value) {
    return
  }

  if (identityEmailUnavailable.value) {
    submitState.error = missingIdentityEmailMessage
    return
  }

  if (identityEmailUnverified.value) {
    return
  }

  submitState.pending = true

  try {
    if (actor.value?.kind === 'authenticated_identity') {
      await apiFetch('/api/account/registration', {
        method: 'POST',
        body: {
          returnTo: returnTo.value,
          privacyPolicyDocumentId: privacyPolicyDocument.value.id,
          platformTermsDocumentId: platformTermsDocument.value.id
        }
      })
    } else if (actor.value?.kind === 'platform_user') {
      await Promise.all([
        apiFetch('/api/platform-document-acceptances', {
          method: 'POST',
          body: {
            platformDocumentId: privacyPolicyDocument.value.id
          }
        }),
        apiFetch('/api/platform-document-acceptances', {
          method: 'POST',
          body: {
            platformDocumentId: platformTermsDocument.value.id
          }
        })
      ])
    } else {
      submitState.pending = false
      return
    }
  } catch (error) {
    const apiError = normalizeApiError(error)

    if (apiError.code === 'platform_account_sign_in_required') await refreshAccount()
    if (apiError.code === 'identity_email_unverified') {
      clearConfirmation()
    }
    submitState.error = getAccountRegistrationSubmitErrorMessage(apiError)
    submitState.pending = false
    return
  }

  const nextTransition = resolveAccountRegistrationCompletedTransition(returnTo.value)

  registrationCompletedTransition.value = nextTransition
  submitState.pending = false
  await nextTick()

  try {
    await refresh()
    await navigateTo(nextTransition.to, { replace: true })
  } catch {
    // Keep the completed handoff visible if navigation fails after consent is recorded.
  }
}

useSeoMeta({
  title: 'Finish Setting Up Your Account | Codex Events',
  description: 'Accept the current Privacy Policy and Terms so you can continue.'
})
</script>

<template>
  <div class="pb-14">
    <section class="border-b border-black/8 dark:border-white/[0.08]">
      <AppContainer class="max-w-none pb-0 pt-2 sm:pt-3">
        <div class="pb-4">
          <div class="space-y-2">
            <h1 class="text-[28px] font-semibold tracking-[-0.02em] text-highlighted dark:text-white">
              {{ accountRegistrationIntro.title }}
            </h1>
            <p class="max-w-3xl text-[15px] text-neutral-700 dark:text-[#A3A3A3]">
              {{ accountRegistrationIntro.description }}
            </p>
          </div>
        </div>
      </AppContainer>
    </section>

    <AppContainer class="max-w-none space-y-6 pt-6">
      <article
        v-if="registrationCompletedTransition"
        aria-live="polite"
        class="rounded-xl border border-success/30 bg-success/10 px-6 py-6 shadow-[0_24px_54px_-42px_rgba(16,110,66,0.45)]"
      >
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div class="flex size-12 shrink-0 items-center justify-center rounded-full border border-success/30 bg-white/80 text-success-700 dark:bg-black/20 dark:text-success-300">
            <AppIcon
              name="i-lucide-loader-circle"
              class="size-5 animate-spin"
            />
          </div>

          <div class="space-y-2">
            <p class="text-[11px] font-semibold uppercase tracking-[0.18em] text-success-700 dark:text-success-300">
              {{ registrationCompletedTransition.eyebrow }}
            </p>
            <h2 class="text-[24px] font-semibold tracking-[-0.02em] text-highlighted dark:text-white">
              {{ registrationCompletedTransition.title }}
            </h2>
            <p class="max-w-2xl text-[14px] leading-6 text-neutral-700 dark:text-[#B4B4B4]">
              {{ registrationCompletedTransition.description }}
            </p>
          </div>
        </div>
      </article>

      <AppAlert
        v-else-if="sessionError || documentsError"
        color="error"
        variant="soft"
        title="Unable to load account registration"
        :description="(sessionError ?? documentsError)?.message"
      />

      <AppAlert
        v-else-if="status !== 'success' || documentsStatus !== 'success' || checkingAccount"
        color="neutral"
        variant="soft"
        title="Loading account registration"
        description="Resolving your account state and the current platform documents."
      />

      <form
        v-else-if="originalMethod || retryingLink"
        :action="retryingLink ? '/auth/link/complete' : '/auth/link/start'"
        :method="retryingLink ? 'get' : 'post'"
        class="flex flex-col gap-3 sm:flex-row"
      >
        <input
          type="hidden"
          name="returnTo"
          :value="returnTo"
        >
        <AppButton
          v-if="!retryingLink"
          type="submit"
          name="intent"
          value="sign-in"
        >
          Continue with {{ originalMethod }}
        </AppButton>
        <AppButton
          type="submit"
          name="intent"
          value="link"
          color="neutral"
          variant="solid"
        >
          {{ retryingLink ? 'Continue to my account' : 'Link sign-in methods' }}
        </AppButton>
      </form>

      <section
        v-else-if="identityEmailUnverified"
        class="space-y-4"
      >
        <AppAlert
          color="info"
          variant="soft"
          title="Confirm your email to finish registration"
          :description="getUnverifiedIdentityEmailMessage(emailToConfirm)"
        />
        <AppAlert
          v-if="identityEmailVerificationState.sent"
          color="success"
          variant="soft"
          title="Confirmation email sent"
          :description="identityEmailVerificationResentMessage"
        />
        <AppAlert
          v-if="emailConfirmationError"
          color="error"
          variant="soft"
          title="Could not check email confirmation"
          :description="emailConfirmationError"
        />
        <AppAlert
          v-if="identityEmailVerificationState.error"
          color="error"
          variant="soft"
          title="Confirmation email could not be sent"
          :description="identityEmailVerificationState.error"
        />
        <div class="flex flex-wrap justify-end gap-2">
          <AppButton
            type="button"
            color="neutral"
            variant="outline"
            :loading="identityEmailVerificationState.pending"
            :disabled="identityEmailVerificationState.pending || checkingEmailConfirmation"
            @click="resendConfirmation"
          >
            Resend confirmation email
          </AppButton>
          <AppButton
            type="button"
            color="neutral"
            variant="solid"
            :loading="checkingEmailConfirmation"
            :disabled="identityEmailVerificationState.pending || checkingEmailConfirmation"
            class="rounded-lg bg-black px-4 py-2 text-white hover:bg-black/90 hover:text-white dark:bg-white dark:text-black dark:hover:bg-[#ECECEC]"
            @click="checkConfirmation"
          >
            Check email confirmation
          </AppButton>
        </div>
      </section>

      <form
        v-else-if="platformDocumentsUnavailable"
        class="space-y-4"
        @submit.prevent="submitPlatformConsent"
      >
        <AppAlert
          :color="missingDocumentsCopy.alert.color"
          variant="soft"
          :title="missingDocumentsCopy.alert.title"
          :description="missingDocumentsCopy.alert.description"
        />

        <AppAlert
          v-if="identityEmailUnavailable"
          color="warning"
          variant="soft"
          title="Email address required"
          :description="missingIdentityEmailMessage"
        />

        <AppAlert
          v-if="actor?.kind === 'platform_user' && !canOpenLegalSettingsForSetup"
          color="warning"
          variant="soft"
          title="Platform admin setup required"
          description="A platform admin needs to publish the current Privacy Policy and Platform Terms before you can continue."
        />

        <AppAlert
          v-if="submitState.error"
          color="error"
          variant="soft"
          title="Setup could not be completed"
          :description="submitState.error"
        />

        <div class="space-y-3">
          <p
            v-if="missingDocumentsCopy.helperText"
            class="text-sm text-neutral-600 dark:text-[#A3A3A3]"
          >
            {{ missingDocumentsCopy.helperText }}
          </p>

          <div class="flex justify-end">
            <AppButton
              v-if="canSubmitMissingDocumentsFlow"
              type="submit"
              color="neutral"
              variant="solid"
              :loading="submitState.pending"
              :disabled="isSubmitLocked || accountRegistrationBlocked"
              class="rounded-lg bg-black px-4 py-2 text-white hover:bg-black/90 hover:text-white dark:bg-white dark:text-black dark:hover:bg-[#ECECEC]"
            >
              {{ missingDocumentsCopy.submitButtonLabel }}
            </AppButton>
          </div>
        </div>
      </form>

      <form
        v-else
        class="space-y-6"
        @submit.prevent="submitPlatformConsent"
      >
        <AppAlert
          color="info"
          variant="soft"
          title="Platform consent is required"
          description="You need current platform consent before you can use account settings, register for events, or enter participant workspaces."
        />

        <AppAlert
          v-if="identityEmailUnavailable"
          color="warning"
          variant="soft"
          title="Email address required"
          :description="missingIdentityEmailMessage"
        />

        <section
          class="rounded-xl border border-black/8 bg-[#F7F7F8]/80 p-6 dark:border-white/[0.08] dark:bg-[#111111]/80"
        >
          <div class="space-y-4">
            <div class="space-y-2">
              <h2 class="text-[20px] font-medium text-highlighted dark:text-white">
                Privacy Policy
              </h2>
              <p class="text-sm text-neutral-600 dark:text-[#A3A3A3]">
                Version {{ privacyPolicyDocument?.version }}
              </p>
            </div>

            <AppMarkdownRenderer
              :source="privacyPolicyDocument?.content"
              normalize-escaped-newlines
              class="max-h-[24rem] overflow-y-auto rounded-lg border border-black/8 bg-white p-5 dark:border-white/[0.08] dark:bg-black/20"
            />

            <AppCheckbox
              v-model="privacyAccepted"
              :disabled="isSubmitLocked"
            >
              I accept the current Privacy Policy.
            </AppCheckbox>
            <p
              v-if="submitAttempted && !privacyAccepted"
              class="text-[11px] text-error"
            >
              Accept the Privacy Policy to continue.
            </p>
          </div>
        </section>

        <section
          class="rounded-xl border border-black/8 bg-[#F7F7F8]/80 p-6 dark:border-white/[0.08] dark:bg-[#111111]/80"
        >
          <div class="space-y-4">
            <div class="space-y-2">
              <h2 class="text-[20px] font-medium text-highlighted dark:text-white">
                Platform Terms
              </h2>
              <p class="text-sm text-neutral-600 dark:text-[#A3A3A3]">
                Version {{ platformTermsDocument?.version }}
              </p>
            </div>

            <AppMarkdownRenderer
              :source="platformTermsDocument?.content"
              normalize-escaped-newlines
              class="max-h-[24rem] overflow-y-auto rounded-lg border border-black/8 bg-white p-5 dark:border-white/[0.08] dark:bg-black/20"
            />

            <AppCheckbox
              v-model="termsAccepted"
              :disabled="isSubmitLocked"
            >
              I accept the current Platform Terms.
            </AppCheckbox>
            <p
              v-if="submitAttempted && !termsAccepted"
              class="text-[11px] text-error"
            >
              Accept the Platform Terms to continue.
            </p>
          </div>
        </section>

        <div class="space-y-4">
          <AppAlert
            v-if="submitAttempted && missingConsentDocuments.length"
            color="error"
            variant="soft"
            title="Review the required checkboxes"
            :description="`Accept the ${missingConsentDocuments.join(' and ')} above to continue.`"
          />

          <AppAlert
            v-if="submitState.error"
            color="error"
            variant="soft"
            title="Registration could not be completed"
            :description="submitState.error"
          />

          <div class="flex justify-end">
            <AppButton
              type="submit"
              color="neutral"
              variant="solid"
              :loading="submitState.pending"
              :disabled="isSubmitLocked || accountRegistrationBlocked"
              class="rounded-lg bg-black px-4 py-2 text-white hover:bg-black/90 hover:text-white dark:bg-white dark:text-black dark:hover:bg-[#ECECEC]"
            >
              Continue
            </AppButton>
          </div>
        </div>
      </form>
    </AppContainer>
  </div>
</template>
