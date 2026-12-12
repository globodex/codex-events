import { createError, defineEventHandler, getQuery, getRequestHeader, readBody, sendRedirect, setResponseHeader } from 'h3'
import { z } from 'zod'

import { normalizeAuthReturnTo } from '#shared/domains/accounts/auth-navigation'
import {
  authenticateWithCodex,
  setLocalCodexUser
} from '#server/auth/local-codex-auth'

const signInMethod = z.enum(['email', 'password', 'google', 'github'])
const signInEmail = z.string().trim().max(254)
  .pipe(z.email({ pattern: z.regexes.html5Email }))

export default defineEventHandler(async (event) => {
  const runtimeConfig = useRuntimeConfig(event)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')

  if (runtimeConfig.localAuthFixtures) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Use a saved BDD persona session.'
    })
  }

  const queryReturnTo = getQuery(event).returnTo
  const returnTo = normalizeAuthReturnTo(
    typeof queryReturnTo === 'string' ? queryReturnTo : null,
    '/account'
  )

  if (runtimeConfig.localCodexAuth) {
    const user = await authenticateWithCodex()
    setLocalCodexUser(event, user.email)

    return sendRedirect(event, returnTo)
  }

  if (event.method === 'GET') {
    return sendRedirect(event, '/auth/sign-in?returnTo=' + encodeURIComponent(returnTo))
  }
  const { auth0 } = runtimeConfig
  if (event.method !== 'POST' || getRequestHeader(event, 'origin') !== new URL(auth0.appBaseUrl).origin) {
    throw createError({ statusCode: 403, statusMessage: 'Start sign-in on Codex Events.' })
  }

  const body = await readBody(event)
  const method = signInMethod.safeParse(body?.method)
  if (!method.success) throw createError({ statusCode: 400, statusMessage: 'Choose a sign-in method.' })
  const connection = {
    email: 'email',
    password: auth0.databaseConnectionName,
    google: auth0.googleConnectionName,
    github: auth0.githubConnectionName
  }[method.data]
  if (!connection) throw createError({ statusCode: 400, statusMessage: 'This sign-in method is unavailable.' })
  const email = signInEmail.safeParse(body.email)
  if (method.data === 'email' && !email.success) {
    throw createError({ statusCode: 400, statusMessage: 'Enter a valid email address.' })
  }
  const authorizationUrl = await useAuth0(event).startInteractiveLogin({
    authorizationParams: {
      connection,
      ...((method.data === 'email' || method.data === 'password') && email.success ? { login_hint: email.data } : {})
    },
    appState: {
      returnTo: new URL(returnTo, auth0.appBaseUrl).toString()
    }
  })

  return sendRedirect(event, authorizationUrl.href, 303)
})
