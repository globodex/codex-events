import type { Ref } from 'vue'
import type { SessionActor } from '~/domains/accounts/session-actor'
import type { ApiDataResponse } from '~/lib/api'
import type { OriginalSignInMethod } from '#shared/domains/accounts/auth-navigation'

import { useDocumentVisibility, useEventListener, useThrottleFn } from '@vueuse/core'
import { getIdentityEmailVerificationResendErrorMessage } from '~/domains/accounts/registration'
import { normalizeApiError } from '~/lib/api'

const verificationPath = '/api/account/email-verification'

export function useAccountRegistrationEmail(actor: Readonly<Ref<SessionActor | null>>) {
  const apiFetch = useApiClient()
  const identityEmail = computed(() => {
    const identity = actor.value
    return identity?.kind === 'authenticated_identity' ? identity.sessionUser.email?.trim() ?? '' : ''
  })
  const emailToConfirm = computed(() => actor.value?.sessionUser?.email_verified ? '' : identityEmail.value)
  const confirmationKey = computed(() => `account-registration-email:${actor.value?.sessionUser?.sub ?? ''}:${identityEmail.value}`)
  const verification = useApiData(
    confirmationKey,
    async ({ apiFetch, signal }) => {
      const key = confirmationKey.value
      if (!identityEmail.value) return { key, verified: false, originalMethod: undefined }
      const { data } = await apiFetch<ApiDataResponse<{ verified: boolean, originalMethod?: OriginalSignInMethod }>>(
        verificationPath, { signal }
      )
      return { key, ...data }
    },
    { server: false }
  )
  const currentResult = computed(() => {
    const result = verification.data.value
    return result?.key === confirmationKey.value ? result : null
  })
  const confirmationRequired = computed(() => Boolean(emailToConfirm.value) && !currentResult.value?.verified)
  const resendState = reactive({ pending: false, sent: false, error: '' })
  const requests = useAbortableRequest()

  async function checkConfirmation() {
    if (confirmationRequired.value) {
      await verification.refresh()
    }
  }

  const visibility = useDocumentVisibility()
  const checkOnReturn = useThrottleFn(checkConfirmation, 250)

  function checkVisibleConfirmation() {
    if (visibility.value === 'visible') {
      void checkOnReturn()
    }
  }

  watch(visibility, checkVisibleConfirmation)
  useEventListener('focus', checkVisibleConfirmation)
  useEventListener('pageshow', (event) => {
    if (event.persisted) {
      checkVisibleConfirmation()
    }
  })

  async function resendConfirmation() {
    const key = confirmationKey.value
    const signal = requests.createSignal('resend-confirmation')
    Object.assign(resendState, { pending: true, sent: false, error: '' })

    try {
      await apiFetch(verificationPath, { method: 'POST', signal })
      if (!signal.aborted && confirmationKey.value === key) {
        resendState.sent = true
      }
    } catch (error) {
      if (signal.aborted || confirmationKey.value !== key) {
        return
      }

      const apiError = normalizeApiError(error)
      if (apiError.code === 'identity_email_already_verified') {
        await verification.refresh()
      } else {
        resendState.error = getIdentityEmailVerificationResendErrorMessage(apiError)
      }
    } finally {
      if (!signal.aborted) {
        resendState.pending = false
      }
    }
  }

  return {
    emailToConfirm,
    originalMethod: computed(() => currentResult.value?.originalMethod),
    checkingAccount: computed(() => Boolean(identityEmail.value) && !emailToConfirm.value && verification.pending.value),
    refreshAccount: verification.refresh,
    confirmationRequired,
    checking: verification.pending,
    checkError: computed(() => verification.error.value && normalizeApiError(verification.error.value).message),
    checkConfirmation,
    clearConfirmation: verification.clear,
    resendState,
    resendConfirmation
  }
}
