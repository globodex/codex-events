import { validateHostHeader } from '@modelcontextprotocol/server'
import { createMcpHandler } from 'agents/mcp/server'
import { defineEventHandler, getRequestHeader, setResponseHeader, setResponseStatus, toWebRequest } from 'h3'

import { mcpOAuthScope } from '#shared/http/mcp'
import { setRequestActor } from '#server/auth/actor'
import { getDatabase } from '#server/database/client'
import { authenticateMcpRequest } from '#server/domains/mcp/authentication'
import {
  mcpProtectedResourceMetadataUrl,
  resolveMcpOAuthConfiguration
} from '#server/domains/mcp/oauth'
import { createEventsMcpServer } from '#server/domains/mcp/server'
import { coalesceMcpTokenLastUse } from '#server/domains/mcp/tokens'
import { assertMcpRateLimit } from '#server/utils/rate-limit'

function configuredHostnames(value: string | undefined, fallback: string[]) {
  const values = value?.split(',').map(item => item.trim().toLowerCase()).filter(Boolean) ?? []
  return values.length > 0 ? values : fallback
}

function bearerCredential(authorization: string | undefined) {
  const match = /^Bearer +([^\s]+)$/iu.exec(authorization ?? '')
  return match?.[1] ?? null
}

function validatedOriginHostname(origin: string | null) {
  if (!origin) return { ok: true as const, hostname: null }
  try {
    const parsed = new URL(origin)
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.origin !== origin) {
      return { ok: false as const }
    }
    return { ok: true as const, hostname: parsed.hostname.toLowerCase() }
  } catch {
    return { ok: false as const }
  }
}

function forbiddenRequestTargetResponse() {
  return Response.json({
    error: { code: 'mcp_request_target_forbidden', message: 'The MCP request target is not allowed.' }
  }, { status: 403 })
}

export default defineEventHandler(async (event) => {
  const request = toWebRequest(event)
  const config = useRuntimeConfig(event).mcp
  const allowedHostnames = configuredHostnames(config?.allowedHostnames, ['localhost'])
  const allowedOriginHostnames = configuredHostnames(config?.allowedOriginHostnames, ['localhost'])
  const host = validateHostHeader(request.headers.get('host'), allowedHostnames)
  const origin = validatedOriginHostname(request.headers.get('origin'))
  if (!host.ok || !origin.ok || (origin.hostname && !allowedOriginHostnames.includes(origin.hostname))) {
    return forbiddenRequestTargetResponse()
  }

  if (request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  }

  if (getRequestHeader(event, 'cookie')) {
    setResponseStatus(event, 400)
    return { error: { code: 'mcp_cookies_rejected', message: 'Cookies are not accepted by the MCP endpoint.' } }
  }

  const credential = bearerCredential(getRequestHeader(event, 'authorization'))
  const database = getDatabase(event)
  const oauthConfiguration = resolveMcpOAuthConfiguration({
    auth0Domain: useRuntimeConfig(event).auth0.domain,
    resourceUrl: config?.resourceUrl
  })
  let authenticated
  try {
    authenticated = credential ? await authenticateMcpRequest(database, credential, oauthConfiguration) : null
  } catch {
    return Response.json({
      error: { code: 'mcp_authentication_unavailable', message: 'MCP sign-in is temporarily unavailable.' }
    }, { status: 503 })
  }
  if (!authenticated) {
    if (oauthConfiguration) {
      setResponseHeader(
        event,
        'www-authenticate',
        `Bearer resource_metadata="${mcpProtectedResourceMetadataUrl(oauthConfiguration)}", scope="${mcpOAuthScope}"`
        + (credential ? ', error="invalid_token"' : '')
      )
    }
    setResponseStatus(event, 401)
    return { error: { code: 'invalid_mcp_credential', message: 'The MCP access credential is invalid.' } }
  }

  await assertMcpRateLimit(event, authenticated.rateLimitKey)
  setRequestActor(event, authenticated.actor)
  if (authenticated.method === 'manual_token') {
    await coalesceMcpTokenLastUse(database, authenticated.auditEntityId)
  }

  const handler = createMcpHandler(() => createEventsMcpServer(event, authenticated), {
    allowedHostnames,
    allowedOriginHostnames,
    legacy: 'stateless',
    responseMode: 'json'
  })
  return handler.fetch(request)
})
