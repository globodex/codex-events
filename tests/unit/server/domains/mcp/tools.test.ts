import { describe, expect, test } from 'vitest'

import { loadApplicationOperationCatalog } from '../../../../../server/application/operations/catalog'
import { listApplicationOperations, listApplicationOperationsForCapabilities } from '../../../../../server/application/operations/registry'
import { discoverActions, executionTools, mcpTools, selectAction, validateActionInput } from '../../../../../server/domains/mcp/tools'

describe('MCP action directory', () => {
  test('routes every eligible action once, with a matching risk level and serializable input schema', async () => {
    await loadApplicationOperationCatalog()
    const operations = listApplicationOperations()
    const { actions } = discoverActions(operations, {})
    const actionIds = Object.values(actions!).flat().sort()
    const toolNames = Object.keys(actions!).sort()
    expect(actionIds).toEqual(operations.map(item => item.id).sort())
    expect(toolNames).toEqual(executionTools.map(tool => tool.name).sort())
    expect(mcpTools).toHaveLength(14)

    for (const operation of operations) {
      const description = discoverActions(operations, { action: operation.id })
      const tool = executionTools.find(item => item.name === description.tool)!
      expect(actions![tool.name]).toContain(operation.id)
      expect(description.inputSchema, operation.id).toMatchObject({ type: 'object' })
      expect(selectAction(operations, operation.id, tool.name)).toBe(operation)
      expect(tool.annotations.readOnlyHint).toBe(operation.effect === 'read')
      expect(tool.annotations.destructiveHint).toBe(operation.annotations.destructiveHint)
      if (/(?:^|\.)prizes?(?:\.|$)|prize-redemptions/u.test(operation.id)) {
        expect(tool.name).toMatch(/^participation_/u)
      }
    }
  }, 15_000)

  test('keeps unavailable schemas private and validates input before event creation', async () => {
    await loadApplicationOperationCatalog()
    const participant = listApplicationOperationsForCapabilities(new Set(['public', 'platform_account', 'platform_user']))
    const organizer = listApplicationOperationsForCapabilities(new Set(['event_organizer']))
    const action = 'post.events'
    expect(() => discoverActions(participant, { action })).toThrowError(expect.objectContaining({ code: 'mcp_action_not_available' }))
    const description = discoverActions(organizer, { action })
    expect(description).toMatchObject({
      tool: 'events_write', effect: 'create', inputSchema: { properties: { body: expect.any(Object) } }
    })
    expect(JSON.stringify(description.inputSchema)).toContain('eventType')
    const operation = selectAction(organizer, action, description.tool)
    expect(() => validateActionInput(operation, { body: {} })).toThrowError(expect.objectContaining({ code: 'invalid_request' }))
  })
})
