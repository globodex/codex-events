import { afterEach, describe, expect, test } from 'vitest'

import certificatesPageGetHandler from '../../../../server/api/account/events/[slug]/certificates.get'
import {
  eventRoleAssignments,
  events,
  userApplications,
  users
} from '../../../../server/database/schema'
import { accountEventCertificatesPageSchema } from '../../../../shared/domains/events/account-event-certificates-page'
import { createApiRouteTestHarness } from '../../../support/backend/api-route'

const now = '2026-08-19T12:00:00.000Z'
const eventId = 'event_certificates_page'
// More confirmed participants than the 100 that the page once held.
const participantCount = 101

describe('account event certificates page reads', () => {
  const harnesses: Array<ReturnType<typeof createApiRouteTestHarness>> = []

  afterEach(async () => {
    while (harnesses.length > 0) {
      await harnesses.pop()?.d1Database.close()
    }
  })

  async function addPerson(
    harness: ReturnType<typeof createApiRouteTestHarness>,
    userId: string,
    registration?: { status: 'submitted' | 'approved', submittedAt: string }
  ) {
    await harness.database.insert(users).values({
      id: userId,
      auth0Subject: `auth0|${userId}`,
      email: `${userId}@example.com`,
      displayName: userId
    })

    if (registration) {
      await harness.database.insert(userApplications).values({
        id: `${userId}_application`,
        eventId,
        userId,
        status: registration.status,
        submittedAt: registration.submittedAt,
        updatedAt: now
      })
    }
  }

  test('lists every confirmed participant, also past the first 100, without event staff', async () => {
    const harness = createApiRouteTestHarness({
      routes: [
        { method: 'get', path: '/api/account/events/:slug/certificates', handler: certificatesPageGetHandler }
      ],
      sessionUser: {
        sub: 'auth0|certificates_admin',
        email: 'certificates_admin@example.com',
        name: 'Certificates admin'
      }
    })
    harnesses.push(harness)
    await addPerson(harness, 'certificates_admin')
    await harness.database.insert(events).values({
      id: eventId,
      eventType: 'build',
      name: 'Certificates page fixture',
      slug: 'certificates-page-fixture',
      description: 'An event with more confirmed participants than one step of a list.',
      city: 'Vienna',
      country: 'Austria',
      address: 'Event address',
      registrationOpensAt: now,
      registrationClosesAt: '2026-08-20T12:00:00.000Z',
      state: 'completed',
      maxTeamMembers: 1,
      createdByUserId: 'certificates_admin',
      createdAt: now,
      updatedAt: now
    })
    await harness.database.insert(eventRoleAssignments).values({
      id: 'certificates_admin_role',
      eventId,
      userId: 'certificates_admin',
      role: 'event_admin',
      createdAt: now
    })

    // Participant number n registered n minutes after the start of the day, so the newest is the last one.
    for (let number = 1; number <= participantCount; number += 1) {
      const submittedAt = new Date(Date.UTC(2026, 7, 1, 0, number)).toISOString()

      await addPerson(harness, `participant_${String(number).padStart(3, '0')}`, { status: 'approved', submittedAt })
    }

    // A confirmed registration of a staff member, and a registration that is not confirmed.
    await addPerson(harness, 'staff_member', { status: 'approved', submittedAt: now })
    await harness.database.insert(eventRoleAssignments).values({
      id: 'staff_member_role',
      eventId,
      userId: 'staff_member',
      role: 'staff',
      isStaff: true,
      createdAt: now
    })
    await addPerson(harness, 'waiting_member', { status: 'submitted', submittedAt: now })

    const response = await harness.request('/api/account/events/certificates-page-fixture/certificates')
    const body = await response.json() as { data: { page: { applications: Array<Record<string, unknown>> } } }
    const page = accountEventCertificatesPageSchema.parse(body.data.page)

    expect(response.status).toBe(200)
    expect(page.applications).toHaveLength(participantCount)
    expect(page.applications.at(0)?.userId).toBe('participant_101')
    expect(page.applications.at(-1)?.userId).toBe('participant_001')
    expect(page.applications.map(application => application.userId)).not.toContain('staff_member')
    expect(page.staff).toMatchObject([{ role: 'staff', userId: 'staff_member', certificateHiddenAt: null, certificateRevokedAt: null }])
    expect(page.staff[0]).not.toHaveProperty('checkedInAt')
    expect(page.applications.map(application => application.userId)).not.toContain('waiting_member')
    // A row holds only what the Certificates tab shows, not the whole registration.
    expect(Object.keys(body.data.page.applications[0]!).sort()).toEqual([
      'certificateEmailQueuedAt',
      'certificateEmailSentAt',
      'certificateHiddenAt',
      'certificateRevokedAt',
      'checkInOverrideStatus',
      'checkInSource',
      'checkedInAt',
      'id',
      'user',
      'userId'
    ])
    expect(page.applications.at(0)?.user).toEqual({
      displayName: 'participant_101',
      email: 'participant_101@example.com',
      lumaEmail: null,
      profileIconRevision: 0
    })
  })
})
