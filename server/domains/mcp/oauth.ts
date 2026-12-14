import type { JWTVerifyGetKey } from 'jose'
import { createRemoteJWKSet, errors, jwtVerify } from 'jose'

import { mcpOAuthScope, mcpResourceUrl } from '#shared/http/mcp'
import type { AppDatabase } from '#server/database/client'
import { findPlatformUserByAuth0SubjectWithConsent } from '#server/domains/accounts/auth-identities'

export interface McpOAuthConfiguration {
  issuer: string
  resourceUrl: string
}

const remoteKeySets = new Map<string, JWTVerifyGetKey>()

function normalizeIssuer(domain: string | undefined) {
  const value = domain?.trim()
  if (!value) return null

  try {
    const url = new URL(value.startsWith('http://') || value.startsWith('https://') ? value : `https://${value}`)
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) return null
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null
    return url.toString()
  } catch {
    return null
  }
}

export function resolveMcpOAuthConfiguration(input: {
  auth0Domain?: string
  resourceUrl?: string
}): McpOAuthConfiguration | null {
  const issuer = normalizeIssuer(input.auth0Domain)
  const resourceUrl = mcpResourceUrl(input.resourceUrl)
  return issuer && resourceUrl
    ? { issuer, resourceUrl }
    : null
}

export function buildMcpProtectedResourceMetadata(configuration: McpOAuthConfiguration) {
  return {
    resource: configuration.resourceUrl,
    authorization_servers: [configuration.issuer],
    bearer_methods_supported: ['header'],
    // Advertised so clients request exactly what the tenant grants; without
    // this, clients guess scopes and then warn that not all were granted.
    scopes_supported: [mcpOAuthScope]
  }
}

export function mcpProtectedResourceMetadataUrl(configuration: McpOAuthConfiguration) {
  return new URL('/.well-known/oauth-protected-resource', configuration.resourceUrl).toString()
}

function remoteKeySet(configuration: McpOAuthConfiguration) {
  const existing = remoteKeySets.get(configuration.issuer)
  if (existing) return existing

  const created = createRemoteJWKSet(new URL('.well-known/jwks.json', configuration.issuer))
  remoteKeySets.set(configuration.issuer, created)
  return created
}

export async function verifyMcpOAuthAccessToken(
  credential: string,
  configuration: McpOAuthConfiguration,
  keySet: JWTVerifyGetKey = remoteKeySet(configuration)
) {
  const { payload } = await jwtVerify(credential, keySet, {
    algorithms: ['RS256'],
    issuer: configuration.issuer,
    audience: configuration.resourceUrl,
    requiredClaims: ['sub', 'exp', 'iat']
  })
  const subject = payload.sub?.trim() ?? ''
  const clientId = typeof payload.client_id === 'string'
    ? payload.client_id.trim()
    : typeof payload.azp === 'string'
      ? payload.azp.trim()
      : ''
  if (!subject || !clientId) return null

  return { subject, clientId }
}

export async function authenticateMcpOAuthCredential(
  database: AppDatabase,
  credential: string,
  configuration: McpOAuthConfiguration,
  keySet?: JWTVerifyGetKey
) {
  const claims = await verifyMcpOAuthAccessToken(credential, configuration, keySet).catch((error: unknown) => {
    // Invalid tokens need a fresh sign-in. A key service outage does not.
    if (error instanceof errors.JWTExpired || error instanceof errors.JWTClaimValidationFailed
      || error instanceof errors.JWTInvalid || error instanceof errors.JWSInvalid
      || error instanceof errors.JWSSignatureVerificationFailed || error instanceof errors.JWKSNoMatchingKey
      || error instanceof errors.JOSEAlgNotAllowed || error instanceof errors.JOSENotSupported) return null
    throw error
  })
  if (!claims) return null

  const identity = await findPlatformUserByAuth0SubjectWithConsent(database, claims.subject)
  return identity ? { ...identity, ...claims } : null
}
