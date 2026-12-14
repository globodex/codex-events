import { resolveMcpPlatformActor, type PlatformActor } from '#server/auth/actor'
import type { AppDatabase } from '#server/database/client'
import { authenticateMcpCredential, mcpTokenCredentialPrefix } from '#server/domains/mcp/tokens'
import {
  authenticateMcpOAuthCredential,
  type McpOAuthConfiguration
} from '#server/domains/mcp/oauth'

export interface McpAuthentication {
  actor: PlatformActor
  method: 'manual_token' | 'oauth'
  rateLimitKey: string
  auditEntityType: 'mcp_access_token' | 'mcp_oauth_client'
  auditEntityId: string
}

export async function authenticateMcpRequest(
  database: AppDatabase,
  credential: string,
  oauthConfiguration: McpOAuthConfiguration | null
): Promise<McpAuthentication | null> {
  if (credential.startsWith(mcpTokenCredentialPrefix)) {
    const record = await authenticateMcpCredential(database, credential)
    if (!record) return null
    return {
      method: 'manual_token',
      actor: resolveMcpPlatformActor(record.user, record.hasAcceptedCurrentPlatformDocuments === 1, record.user.auth0Subject),
      rateLimitKey: `manual:${record.token.id}`,
      auditEntityType: 'mcp_access_token',
      auditEntityId: record.token.id
    }
  }

  if (!oauthConfiguration) return null
  const identity = await authenticateMcpOAuthCredential(database, credential, oauthConfiguration)
  if (!identity) return null
  return {
    method: 'oauth',
    actor: resolveMcpPlatformActor(identity.user, identity.hasAcceptedCurrentPlatformDocuments, identity.subject),
    rateLimitKey: `oauth:${identity.user.id}:${identity.clientId}`,
    auditEntityType: 'mcp_oauth_client',
    auditEntityId: identity.clientId
  }
}
