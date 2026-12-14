import { eq } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import notifications from '../../../../server/api/account/board-notifications.get'
import readBoard from '../../../../server/api/account/events/[slug]/board.get'
import post from '../../../../server/api/account/events/[slug]/board.post'
import entry from '../../../../server/api/account/events/[slug]/entry.get'
import { eventRoleAssignments, events, userApplications, users } from '../../../../server/database/schema'
import { createApiRouteTestHarness } from '../../../support/backend/api-route'
import { stubAuth0Session } from '../../../support/backend/runtime'

const route = '/api/account/events/:slug/board'
const board = '/api/account/events/build-day/board'
const alerts = '/api/account/board-notifications'
const question = { kind: 'question', body: '  Where is lunch?  ' }
const announcement = { kind: 'announcement', body: 'Showcase starts at five.' }

function session(id: string) {
  return { sub: `auth0|${id}`, email: `${id}@example.com` }
}

describe('event message board', () => {
  let harness: ReturnType<typeof createApiRouteTestHarness>

  beforeEach(async () => {
    harness = createApiRouteTestHarness({
      routes: [
        { method: 'get', path: route, handler: readBoard },
        { method: 'get', path: '/api/account/events/:slug/entry', handler: entry },
        { method: 'post', path: route, handler: post },
        { method: 'get', path: alerts, handler: notifications }
      ],
      sessionUser: session('alice')
    })
    const { database } = harness
    await database.insert(users).values(['alice', 'bob', 'pending', 'staff', 'admin', 'judge', 'platform'].map(id => ({
      id, auth0Subject: session(id).sub, email: session(id).email, displayName: id, isPlatformAdmin: id === 'platform'
    })))
    await database.insert(events).values(['build-day', 'other-event'].map(slug => ({
      id: slug, slug, name: slug, description: 'Build day', city: 'Vienna', country: 'Austria', address: 'Venue',
      eventType: 'build' as const, state: 'registration_open' as const, maxTeamMembers: 1, createdByUserId: 'admin',
      registrationOpensAt: '2020-01-01T00:00:00.000Z', registrationClosesAt: '2099-01-01T00:00:00.000Z'
    })))
    await database.insert(eventRoleAssignments).values([
      { userId: 'staff', role: 'staff', eventId: 'build-day', isStaff: true },
      { userId: 'admin', role: 'event_admin', eventId: 'build-day' },
      { userId: 'judge', role: 'judge', eventId: 'build-day', isInJudgePool: true }
    ])
    await database.insert(userApplications).values([
      { userId: 'alice', eventId: 'build-day', status: 'approved' },
      { userId: 'bob', eventId: 'build-day', status: 'approved' },
      { userId: 'pending', eventId: 'build-day', status: 'submitted' }
    ])
  })

  afterEach(async () => {
    vi.unstubAllGlobals()
    await harness.d1Database.close()
  })

  function request(id: string, body?: object, path = board) {
    stubAuth0Session(session(id))
    return harness.request(path, body ? { method: 'POST', body: JSON.stringify(body) } : {})
  }

  async function read(id: string, path = board) {
    const response = await request(id, undefined, path)
    expect(response.status).toBe(200)
    const { data } = await response.json()
    return data
  }

  test('shares one answer, protects participant identity and alerts only the asker about a reply', async () => {
    const posted = await request('alice', question)
    expect(posted.status).toBe(200)
    const { data: { id } } = await posted.json()
    const reply = { kind: 'answer', questionId: id, body: 'In the courtyard.' }
    expect((await request('bob', reply)).status).toBe(403)
    expect((await request('platform', reply, '/api/account/events/other-event/board')).status).toBe(409)
    expect((await request('staff', reply)).status).toBe(200)
    expect((await request('admin', { ...reply, body: 'Another answer' })).status).toBe(409)
    expect((await request('admin', announcement)).status).toBe(200)

    const { page } = await read('bob')
    expect(page.questions).toEqual([{
      id, body: question.body.trim(), mine: false, isTeamQuestion: false, createdAt: expect.any(String),
      answer: reply.body, answeredAt: expect.any(String)
    }])
    expect(page.announcements).toEqual([{ body: announcement.body, id: expect.any(String), createdAt: expect.any(String) }])
    const own = await read('alice')
    expect(own.page.questions[0].mine).toBe(true)
    for (const id of ['alice', 'bob']) {
      const data = await read(id, alerts)
      expect(data.boards).toEqual([{
        eventId: 'build-day', name: 'build-day', slug: 'build-day',
        announcement: page.announcements[0].createdAt, answer: id === 'alice' ? page.questions[0].answeredAt : null
      }])
    }
  })

  test('publishes a complete team Q&A without a participant or a personal answer alert', async () => {
    const pair = { kind: 'qa', body: 'Where is check-in?', answer: ' At the front desk. ' }
    expect((await request('alice', pair)).status).toBe(403)
    expect((await request('judge', pair)).status).toBe(403)
    expect((await request('staff', { ...pair, answer: '  ' })).status).toBe(400)
    expect((await request('admin', { ...pair, body: '' })).status).toBe(400)
    expect((await request('staff', pair)).status).toBe(200)
    const { page } = await read('alice')
    expect(page.questions).toEqual([{
      id: expect.any(String), createdAt: expect.any(String), answeredAt: expect.any(String),
      body: pair.body, answer: pair.answer.trim(), isTeamQuestion: true, mine: false
    }])
    const secondAnswer = { kind: 'answer', body: 'More', questionId: page.questions[0].id }
    expect((await request('admin', secondAnswer)).status).toBe(409)
    await harness.database.insert(userApplications).values({ userId: 'admin', eventId: 'build-day', status: 'approved' })
    expect((await request('admin', pair)).status).toBe(200)
    expect((await read('admin')).page.questions.every((q: { mine: boolean }) => !q.mine)).toBe(true)
    expect((await read('admin', alerts)).boards[0]).toMatchObject({ answer: null, announcement: null })
    const path = '/api/account/events/build-day/entry'
    expect((await read('pending', path)).page.board).toBeNull()
    const strip = (await read('alice', path)).page.board
    expect(strip).toMatchObject({ questionCount: 2, unansweredCount: 0, questions: [], announcements: [] })
    expect((await read('alice', board + '?boardRows=0')).page).toEqual(strip)
  })

  test('enforces access on every read and write, including after withdrawal and hiding', async () => {
    expect((await request('pending')).status).toBe(403)
    expect((await request('pending', question)).status).toBe(403)
    expect((await request('judge')).status).toBe(200)
    expect((await request('judge', announcement)).status).toBe(403)
    expect((await request('staff', question)).status).toBe(403)
    expect((await request('alice', announcement)).status).toBe(403)
    expect((await request('alice', { ...question, body: '   ' })).status).toBe(400)
    expect((await request('alice', { ...question, authorUserId: 'bob' })).status).toBe(400)
    expect((await request('platform', announcement)).status).toBe(200)
    await harness.database.update(userApplications).set({ status: 'withdrawn' }).where(eq(userApplications.userId, 'alice'))
    expect((await request('alice')).status).toBe(403)
    const afterWithdrawal = await read('alice', alerts)
    expect(afterWithdrawal.boards).toEqual([])
    await harness.database.update(events).set({ hiddenAt: new Date().toISOString() })
    expect((await request('bob')).status).toBe(404)
    expect((await request('staff', announcement)).status).toBe(404)
    expect((await request('admin', announcement)).status).toBe(409)
    const afterHiding = await read('bob', alerts)
    expect(afterHiding.boards).toEqual([])
  })

  test('paginates inside one event and keeps a completed board read-only', async () => {
    await request('staff', announcement)
    await request('admin', announcement)
    const posted = await request('alice', question)
    const { data: { id } } = await posted.json()
    await request('bob', { kind: 'question', body: 'Where is the stage?' })
    await request('staff', { kind: 'answer', questionId: id, body: 'By the stage.' })
    const data = await read('alice', board + '?boardRows=1&includeEventShell=true')
    expect(data.page.questions).toMatchObject([{ id, answer: 'By the stage.' }])
    expect(data.shell.tabVisibility.availableTabs).not.toContain('board')
    expect(data.shell.board).toMatchObject({
      announcements: data.page.announcements, questions: [], questionCount: 2, unansweredCount: 1
    })
    expect(data.page.announcements).toHaveLength(1)
    expect(data.page.hasMoreAnnouncements).toBe(true)
    const otherEvent = await read('platform', '/api/account/events/other-event/board')
    expect(otherEvent.page.announcements).toEqual([])
    await harness.database.update(events).set({ state: 'completed' })
    expect((await request('staff', announcement)).status).toBe(409)
    expect((await request('alice', question)).status).toBe(409)
    const completed = await read('alice')
    expect(completed.page).toMatchObject({ isOpen: false, hasMoreAnnouncements: false })
  })
})
