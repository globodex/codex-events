import { defineEventHandler, readBody, sendRedirect, setResponseHeader } from 'h3'

import { requireAuthenticatedActor } from '#server/auth/actor'
import { getDatabase } from '#server/database/client'
import { isRegistrationEmailVerified } from '#server/domains/accounts/email-verification'
import { findRegistrationLinkTarget, signInConnection, startLinkStep } from '#server/domains/accounts/linking'
import { buildAccountRegisterHref, normalizeAuthReturnTo } from '#shared/domains/accounts/auth-navigation'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const body = await readBody(event)
  const returnTo = normalizeAuthReturnTo(typeof body?.returnTo === 'string' ? body.returnTo : null, '/account')
  const intent = body?.intent
  const actor = await requireAuthenticatedActor(event)
  if (actor.hasPlatformAccount) return sendRedirect(event, returnTo, 303)
  const email = actor.sessionUser.email
  const config = useRuntimeConfig(event)
  const target = email && await isRegistrationEmailVerified(actor.sessionUser, config)
    ? await findRegistrationLinkTarget(getDatabase(event), actor.sessionUser.sub, email)
    : null
  if (!target || target === 'conflict' || (intent !== 'link' && intent !== 'sign-in')) {
    return sendRedirect(event, buildAccountRegisterHref(returnTo) + '&linkingError=invalid', 303)
  }
  if (intent === 'link') return startLinkStep(event, { ...target, returnTo }, 'secondary')

  const url = await useAuth0(event).startInteractiveLogin({
    appState: { returnTo: new URL(returnTo, config.auth0.appBaseUrl).href },
    authorizationParams: {
      connection: signInConnection(event, target.primaryAuth0Subject),
      login_hint: target.email,
      prompt: 'login'
    }
  })
  return sendRedirect(event, url.href, 303)
})
