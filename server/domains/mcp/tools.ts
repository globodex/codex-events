import { isSpecType } from '@modelcontextprotocol/server'
import { z } from 'zod'

import { operationDomains, type ApplicationOperation, type OperationDomain } from '#server/application/operations/types'
import { ApiError } from '#server/http/api-error'
import { eventBuilderAppResourceUri } from './event-builder-app'

const domainDescriptions: Record<OperationDomain, string> = {
  events: 'events, schedules and event builder settings',
  participation: 'accounts, applications, teams, submissions, talks, credits and prizes',
  judging: 'judging assignments, scores, finalists and outcomes',
  administration: 'platform settings, roles, staff and operational records'
}

const action = z.string().min(1).describe('Exact action ID from discover_actions.')
export const discovery = {
  name: 'discover_actions',
  description: 'Start here. List available Codex Events actions grouped by tool, optionally for one domain. Pass an action ID to see its tool, effect and input schema without running it.',
  inputSchema: z.strictObject({
    domain: z.enum(operationDomains).optional(),
    action: action.optional()
  }),
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
}

const executionSchema = z.strictObject({
  action,
  input: z.record(z.string(), z.unknown()).describe('Object matching the action schema from discover_actions. Use {} for an empty input.')
})

export const executionTools = [
  ...operationDomains.flatMap(domain => [
    {
      name: `${domain}_read`,
      description: `Read ${domainDescriptions[domain]}.`,
      annotations: discovery.annotations
    },
    {
      name: `${domain}_write`,
      description: `Create or update records for ${domainDescriptions[domain]}.`,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }
    },
    {
      name: `${domain}_destructive`,
      description: `Apply destructive changes to ${domainDescriptions[domain]}. Confirm the exact change first.`,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false }
    }
  ]),
  {
    name: 'events_preview',
    description: 'Score an unsaved event agenda and preview recommendations without saving a draft.',
    annotations: discovery.annotations,
    _meta: { ui: { resourceUri: eventBuilderAppResourceUri } }
  }
].map(tool => ({
  ...tool,
  description: `${tool.description} Use discover_actions to select an action and check its input.`,
  inputSchema: executionSchema
}))

// The SDK's registerTool omits the OAuth extension. Publish the same schemas
// directly through tools/list so no HTTP request or response needs rewriting.
export const mcpTools = [discovery, ...executionTools].map((tool) => {
  const descriptor = {
    ...tool,
    securitySchemes: [{ type: 'oauth2', scopes: [] }],
    inputSchema: z.toJSONSchema(tool.inputSchema, { io: 'input' })
  }
  if (!isSpecType.Tool(descriptor)) throw new Error(`Invalid MCP descriptor for ${tool.name}`)
  return descriptor
})

function executionTool(operation: ApplicationOperation) {
  if (operation.id === 'post.events.builder.analyze') return 'events_preview'
  if (operation.effect === 'read') return `${operation.domain}_read`
  return `${operation.domain}_${operation.annotations.destructiveHint ? 'destructive' : 'write'}`
}

export function selectAction(operations: ApplicationOperation[], id: string, tool?: string) {
  const operation = operations.find(item => item.id === id)
  if (!operation || (tool && tool !== executionTool(operation))) {
    throw new ApiError({
      statusCode: 403,
      code: 'mcp_action_not_available',
      message: 'This action is unavailable here. Call discover_actions to check the current account and tool.'
    })
  }
  return operation
}

export function discoverActions(operations: ApplicationOperation[], { action, domain }: z.infer<typeof discovery.inputSchema>) {
  const available = domain ? operations.filter(item => item.domain === domain) : operations
  if (action) {
    const operation = selectAction(available, action)
    return {
      action,
      tool: executionTool(operation),
      description: operation.description,
      effect: operation.effect,
      inputSchema: z.toJSONSchema(operation.inputSchema, { io: 'input' })
    }
  }

  const actions: Record<string, string[]> = {}
  for (const operation of available) {
    const tool = executionTool(operation)
    actions[tool] ??= []
    actions[tool].push(operation.id)
  }
  return { actions }
}

export function validateActionInput(operation: ApplicationOperation, input: unknown) {
  const result = operation.inputSchema.safeParse(input)
  // The shared executor parses the original wire values. Passing transformed
  // output back into its validators would apply coercions and defaults twice.
  if (result.success) return input
  throw new ApiError({
    statusCode: 400,
    code: 'invalid_request',
    message: `The input for action ${operation.id} did not match the expected schema.`,
    details: {
      action: operation.id,
      issues: result.error.issues.map(({ code, path, message }) => ({ code, path, message }))
    }
  })
}
