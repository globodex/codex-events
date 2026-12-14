import { expect, type APIRequestContext, type Page, type Request, type Route } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import type { EventFloorPlan, EventProgram, ProgramRoom } from '../../../shared/domains/events/program'
import type { EventRecord } from '../../../app/domains/events/records'
import { createAuthenticatedApiClient } from '../support/api-client'
import { openBuilderExtra, openBuilderLevel } from '../support/event-builder'
import { platformFixtureIds } from '../support/platform-fixtures'
import { signInAs } from '../support/session-state'

const { Given, When, Then, After } = createBdd()
const eventPath = `/api/events/${platformFixtureIds.participantApprovedEventId}`
const eventSlug = 'participant-approved-fixture-event'
const workspacePath = `/account/events/${eventSlug}`
const workspaceApiPath = `/api${workspacePath}`
const agendaTabPath = `${workspacePath}?tab=program`
const agendaItem = {
  id: 'bdd-build-time',
  title: 'Build Time',
  startsAt: '2026-11-28T12:00:00.000Z',
  endsAt: '2026-11-28T14:00:00.000Z',
  displayOrder: 0
}
// An agenda item before Build Time. The program names its room.
const checkInItem = {
  id: 'bdd-check-in',
  title: 'Doors open and check-in',
  startsAt: '2026-11-28T11:30:00.000Z',
  endsAt: '2026-11-28T12:00:00.000Z',
  displayOrder: 0
}
const rooms: ProgramRoom[] = [
  { id: 'bdd-makers-room', name: 'Makers Room', area: { x: 0.125, y: 0.125, width: 0.25, height: 0.25 } },
  { id: 'bdd-studio-room', name: 'Studio Room', area: { x: 0.5, y: 0.25, width: 0.375, height: 0.375 } }
]
const openRooms: ProgramRoom[] = [
  { id: 'bdd-quiet-room', name: 'Quiet Room', area: { x: 0.125, y: 0.25, width: 0.25, height: 0.25 } },
  { id: 'bdd-team-room', name: 'Team Room', area: { x: 0.5, y: 0.25, width: 0.25, height: 0.25 } }
]
const buildSessionId = 'bdd-build-session'
const designSessionId = 'bdd-design-session'
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==',
  'base64'
)

async function openRoomsAndSessionsInBuilder(page: Page) {
  await signInAs('platform_admin', page)
  await page.goto(`/admin/events/builder/${eventSlug}`)
  await page.waitForFunction(() =>
    typeof window.useNuxtApp === 'function' && window.useNuxtApp().isHydrating === false
  )
  await openBuilderExtra(page, 'rooms')
}

function builderFloor(page: Page, floorName: string) {
  return page.getByTestId('event-builder-floor-plans').locator('details')
    .filter({ has: page.getByText(floorName, { exact: true }) })
}

async function selectBuilderRoom(page: Page, roomName: string, floorName: string) {
  const floor = builderFloor(page, floorName)
  if (await floor.getAttribute('open') === null) {
    await floor.locator('summary').first().click()
  }
  await floor.getByRole('button', { name: roomName, exact: true }).click()
  return floor
}

async function uploadFloorPlan(api: APIRequestContext, name: string, rooms: ProgramRoom[]) {
  const upload = await api.post(`${eventPath}/floor-plans`, {
    multipart: { name, file: { name: 'floor-plan.png', mimeType: 'image/png', buffer: png } }
  })
  await expect(upload).toBeOK()
  const { data: floorPlan }: { data: EventFloorPlan } = await upload.json()
  await expect(await api.put(`${eventPath}/floor-plans/${floorPlan.id}`, { data: { name, rooms } })).toBeOK()
  return floorPlan
}

Given('the event has two parallel sessions with rooms on {string}', async ({ request }, floorName: string) => {
  void request
  const api = await createAuthenticatedApiClient('platform_admin')
  try {
    const eventResponse = await api.get(eventPath)
    await expect(eventResponse).toBeOK()
    const { data: event }: { data: EventRecord } = await eventResponse.json()
    const blocks = [
      checkInItem,
      agendaItem,
      { id: 'bdd-build', title: 'Build together', startsAt: agendaItem.endsAt, endsAt: '2026-11-28T16:45:00.000Z' },
      { id: 'bdd-meal', title: 'Pizza', startsAt: '2026-11-28T16:45:00.000Z', endsAt: '2026-11-28T17:15:00.000Z' },
      { id: 'bdd-talks', title: 'Presentations', startsAt: '2026-11-28T17:15:00.000Z', endsAt: '2026-11-28T18:45:00.000Z' }
    ]
    const agenda = event.agendaItems.filter(item => !blocks.some(block => block.id === item.id))
    await expect(await api.patch(eventPath, {
      data: {
        agendaItems: [
          ...agenda,
          ...blocks.map((block, index) => ({ ...block, displayOrder: agenda.length + index }))
        ]
      }
    })).toBeOK()

    const floorPlan = await uploadFloorPlan(api, floorName, rooms)
    const program: EventProgram = {
      agendaItemId: agendaItem.id,
      tracks: [
        {
          id: 'bdd-build-track',
          name: 'Build track',
          sessions: [{
            id: buildSessionId,
            title: 'Build a workflow',
            details: null,
            startsAfterMinutes: 15,
            durationMinutes: 30,
            room: { floorPlanId: floorPlan.id, roomId: rooms[0]!.id }
          }]
        },
        {
          id: 'bdd-design-track',
          name: 'Design track',
          sessions: [{
            id: designSessionId,
            title: 'Design a workflow',
            details: null,
            startsAfterMinutes: 15,
            durationMinutes: 45,
            room: { floorPlanId: floorPlan.id, roomId: rooms[1]!.id }
          }]
        }
      ],
      agendaItemRooms: [{ agendaItemId: checkInItem.id, room: { floorPlanId: floorPlan.id, roomId: rooms[0]!.id } }]
    }
    await expect(await api.put(`${eventPath}/program`, { data: program })).toBeOK()
  } finally {
    await api.dispose()
  }
})

Given('the event has open rooms on {string}', async ({ request }, floorName: string) => {
  void request
  const api = await createAuthenticatedApiClient('platform_admin')
  try {
    await uploadFloorPlan(api, floorName, openRooms)
  } finally {
    await api.dispose()
  }
})

When('I open the Agenda tab from my event overview', async ({ page }) => {
  await signInAs('regular_user', page)
  await page.goto(`${workspacePath}?tab=overview`)
  await expect(page.getByRole('tab', { name: 'Overview', exact: true })).toHaveAttribute('aria-selected', 'true')
  const agendaTab = page.getByRole('tab', { name: 'Agenda', exact: true })
  await agendaTab.click()
  await expect(page).toHaveURL(url => url.pathname + url.search === agendaTabPath)
  await expect(agendaTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('region', { name: 'Agenda timeline' })).toBeVisible()
})

Then('both tracks should show their sessions at the same start time', async ({ page }) => {
  const timeline = page.getByTestId('program-timeline')
  await expect(timeline.getByRole('heading', { name: 'Build track' })).toBeVisible()
  await expect(timeline.getByRole('heading', { name: 'Design track' })).toBeVisible()

  const buildSession = timeline.getByTestId(`program-session-${buildSessionId}`)
  const designSession = timeline.getByTestId(`program-session-${designSessionId}`)
  await expect(buildSession).toBeVisible()
  await expect(designSession).toBeVisible()
  const buildBounds = (await buildSession.boundingBox())!
  const designBounds = (await designSession.boundingBox())!
  expect(buildBounds.y).toBe(designBounds.y)
  expect(buildBounds.x).toBeLessThan(designBounds.x)
})

Then('longer agenda blocks should have taller cards with equal gaps', async ({ page }) => {
  const card = (id: string) => page.getByTestId(`program-agenda-item-bdd-${id}`).locator('xpath=..')
  const build = (await card('build').boundingBox())!
  const meal = (await card('meal').boundingBox())!
  const talks = (await card('talks').boundingBox())!

  expect(build.height).toBeGreaterThan(talks.height)
  expect(talks.height).toBeGreaterThan(meal.height)
  expect(meal.y - build.y - build.height).toBe(talks.y - meal.y - meal.height)
})

When('I select each session in the program', async ({ page }) => {
  const plan = page.getByTestId('program-floor-plan')
  const image = plan.getByRole('img', { name: 'Floor plan for Ground floor' })
  await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)

  await page.getByTestId(`program-session-${buildSessionId}`).click()
  await expect(plan.locator('figcaption').getByText('Makers Room', { exact: true })).toBeVisible()
  await expect(plan.getByTestId('program-room-highlight')).toHaveAttribute('style', /left: 12\.5%/u)

  await page.getByTestId(`program-session-${designSessionId}`).click()
})

Then('the floor plan should highlight the selected room', async ({ page }) => {
  const plan = page.getByTestId('program-floor-plan')
  await expect(plan.locator('figcaption').getByText('Studio Room', { exact: true })).toBeVisible()
  await expect(plan.getByTestId('program-room-highlight')).toHaveAttribute('style', /left: 50%/u)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByTestId(`program-session-${designSessionId}`).click()
  await expect(page.getByRole('complementary', { name: 'Map' })).toBeFocused()
  await expect(plan.getByTestId('program-room-highlight')).toHaveAttribute('style', /left: 50%/u)
})

When('I explore the {string} using the map', async ({ page }, floorName: string) => {
  const plan = page.getByTestId('program-floor-plan')
  const floor = page.getByRole('combobox', { name: 'Floor', exact: true })
  await floor.selectOption({ label: floorName })

  await expect(plan.getByRole('img', { name: `Floor plan for ${floorName}`, exact: true })).toBeVisible()
  await expect(plan.getByTestId('program-room-highlight')).toHaveCount(0)

  const quietRoom = plan.getByRole('button', { name: 'Quiet Room', exact: true })
  await quietRoom.click()
  await expect(quietRoom).toHaveAttribute('aria-pressed', 'true')
  await expect(plan.locator('figcaption').getByText('Quiet Room', { exact: true })).toBeVisible()

  const teamRoom = plan.getByRole('button', { name: 'Team Room', exact: true })
  await teamRoom.focus()
  await page.keyboard.press('Enter')
  await expect(teamRoom).toBeFocused()
  await expect(teamRoom).toHaveAttribute('aria-pressed', 'true')
  await expect(quietRoom).toHaveAttribute('aria-pressed', 'false')
  await expect(plan.locator('figcaption').getByText('Team Room', { exact: true })).toBeVisible()
})

When('I select the build session in the agenda', async ({ page }) => {
  await page.getByTestId(`program-session-${buildSessionId}`).click()
})

Then('the map should return to the build session\'s room on {string}', async ({ page }, floorName: string) => {
  const plan = page.getByTestId('program-floor-plan')
  await expect(plan.getByRole('img', { name: `Floor plan for ${floorName}`, exact: true })).toBeVisible()
  const room = plan.getByRole('button', { name: 'Makers Room', exact: true })
  await expect(room).toHaveAttribute('aria-pressed', 'true')
  await expect(plan.locator('figcaption').getByText('Makers Room', { exact: true })).toBeVisible()
})

// The selected session goes into the address, so a shared link opens the same selection.
Then('the address should name the build session', async ({ page }) => {
  await expect(page).toHaveURL(url => url.pathname + url.search === `${agendaTabPath}&session=${buildSessionId}`)
})

When('I reload the Agenda tab', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const workspaceReads: string[] = []
  const trackWorkspaceRead = (request: Request) => {
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.startsWith(`${workspaceApiPath}/`)) {
      workspaceReads.push(url.pathname + url.search)
    }
  }

  page.on('request', trackWorkspaceRead)
  try {
    const addressBeforeReload = page.url()
    await page.reload()
    await expect(page).toHaveURL(addressBeforeReload)
    await expect(page.getByRole('tab', { name: 'Agenda', exact: true })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByTestId(`program-session-${designSessionId}`)).toBeVisible()
    expect(workspaceReads).toEqual([`${workspaceApiPath}/program?includeEventShell=true`])
  } finally {
    page.off('request', trackWorkspaceRead)
  }
})

When('I replace the {string} image while editing a track', async ({ page }, floorName: string) => {
  await openRoomsAndSessionsInBuilder(page)
  const track = page.getByRole('region', { name: 'Build track' }).getByLabel('Track name')
  await track.fill('Updated build track')
  const floor = builderFloor(page, floorName)
  const [replacement] = await Promise.all([
    page.waitForResponse((response) => {
      const path = new URL(response.url()).pathname
      return path.startsWith(`${eventPath}/floor-plans/`)
        && path.endsWith('/image') && response.request().method() === 'POST'
    }),
    floor.locator('input[type=file]').setInputFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: png })
  ])
  expect(replacement.ok(), `Floor replacement returned HTTP ${replacement.status()}`).toBe(true)
})

Then('I can save the track edit in the event builder', async ({ page }) => {
  await expect(page.getByRole('region', { name: 'Updated build track' }).getByLabel('Track name'))
    .toHaveValue('Updated build track')
  const [saved] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === `${eventPath}/program`
      && response.request().method() === 'PUT'),
    page.getByRole('button', { name: 'Save rooms and sessions' }).click()
  ])
  expect(saved.ok(), `Program save returned HTTP ${saved.status()}`).toBe(true)
  const { data }: { data: { program: EventProgram } } = await saved.json()
  expect(data.program.tracks[0]?.name).toBe('Updated build track')
})

When('I leave the builder for the event workspace', async ({ page }) => {
  await page.getByRole('link', { name: 'Back to event', exact: true }).click()
})

When('I reopen the rooms and sessions from the event workspace', async ({ page }) => {
  await page.getByTestId('account-event-edit').click()
  // The tile shows the sessions of the event before its editor has loaded.
  await openBuilderLevel(page, 'extras')
  await expect(page.getByTestId('event-builder-extra-rooms')).toContainText(/\d+ sessions?/)
  await openBuilderExtra(page, 'rooms')
})

Then('the builder should show the saved track name', async ({ page }) => {
  await expect(page.getByRole('region', { name: 'Updated build track' }).getByLabel('Track name'))
    .toHaveValue('Updated build track')
})

Then('the builder should show the two saved routes to {string} on {string}', async ({ page }, roomName: string, floorName: string) => {
  const floor = await selectBuilderRoom(page, roomName, floorName)
  await expect(floor.getByRole('button', { name: 'Route 2', exact: true })).toBeVisible()
  await expect(floor.getByRole('button', { name: 'Remove route' })).toBeVisible()
  // The check-in takes place in the same room.
  await expect(page.getByLabel(checkInItem.title, { exact: true }).locator('option:checked'))
    .toHaveText(`${roomName} · ${floorName}`)
})

When('I draw two routes to {string} on {string} and leave before the save finishes', async ({ page }, roomName: string, floorName: string) => {
  await openRoomsAndSessionsInBuilder(page)
  const floor = await selectBuilderRoom(page, roomName, floorName)
  const map = floor.getByTestId('admin-floor-plan-map')
  const { width, height } = (await map.boundingBox())!
  // The second route starts at another entrance, like a way in from each side of a venue.
  await floor.getByRole('button', { name: 'Draw route' }).click()
  for (const [x, y] of [[0.05, 0.9], [0.05, 0.2], [0.2, 0.2]] as const) {
    await map.click({ position: { x: width * x, y: height * y } })
  }
  await floor.getByRole('button', { name: 'Add route' }).click()
  for (const [x, y] of [[0.95, 0.9], [0.3, 0.3]] as const) {
    await map.click({ position: { x: width * x, y: height * y } })
  }
  const held = Promise.withResolvers<Route>()
  await page.route(`**${eventPath}/floor-plans/*`, held.resolve, { times: 1 })
  await floor.getByRole('button', { name: 'Save floor plan' }).click()
  const route = await held.promise
  expect(route.request().method()).toBe('PUT')
  const saved = await route.fetch()
  await expect(saved).toBeOK()
  const { data }: { data: EventFloorPlan } = await saved.json()
  expect(data.rooms.find(room => room.name === roomName)?.routes?.map(route => route.length)).toEqual([3, 2])
  await page.getByRole('link', { name: 'Back to event', exact: true }).click()
  await expect(page.getByTestId('account-event-edit')).toBeVisible()
  await route.fulfill({ response: saved })
})

When('I open the Agenda tab {int} minutes into Build Time', async ({ page }, minutes: number) => {
  await signInAs('regular_user', page)
  await page.clock.setFixedTime(new Date(Date.parse(agendaItem.startsAt) + minutes * 60_000))
  await page.goto(agendaTabPath)
  await expect(page.getByRole('region', { name: 'Agenda timeline' })).toBeVisible()
})

When('I open the Agenda tab {int} minutes into the check-in', async ({ page }, minutes: number) => {
  await signInAs('regular_user', page)
  await page.clock.setFixedTime(new Date(Date.parse(checkInItem.startsAt) + minutes * 60_000))
  await page.goto(agendaTabPath)
  await expect(page.getByRole('region', { name: 'Agenda timeline' })).toBeVisible()
})

// An agenda block before the program is marked like a session, and the rail shows the current time.
Then('the check-in should be running with {int} minutes left at the current time', async ({ page }, minutes: number) => {
  const now = new Date(Date.parse(checkInItem.endsAt) - minutes * 60_000).toISOString()
  await expect(page.getByTestId(`program-agenda-item-${checkInItem.id}`)).toContainText(`Now · ${minutes}m left`)
  await expect(page.getByTestId('program-now-marker').locator('time')).toHaveAttribute('datetime', now)
  await expect(page.getByTestId(`program-session-${buildSessionId}`)).toContainText('Next · in 35m')
})

Then('both sessions should start next in {int} minutes', async ({ page }, minutes: number) => {
  for (const sessionId of [buildSessionId, designSessionId]) {
    await expect(page.getByTestId(`program-session-${sessionId}`)).toContainText(`Next · in ${minutes}m`)
  }
})

Then('the build session should be running with {int} minutes left', async ({ page }, minutes: number) => {
  await expect(page.getByTestId(`program-session-${buildSessionId}`)).toContainText(`Now · ${minutes}m left`)
  await expect(page.getByTestId('program-now-marker')).toBeVisible()
})

Then('the map should show both routes to {string} only for the build session', async ({ page }, roomName: string) => {
  const plan = page.getByTestId('program-floor-plan')
  await page.getByTestId(`program-session-${buildSessionId}`).click()
  await expect(plan.getByRole('img', { name: `Routes to ${roomName}`, exact: true })).toBeVisible()
  await expect(plan.getByTestId('program-room-route')).toHaveCount(2)

  await page.getByTestId(`program-session-${designSessionId}`).click()
  await expect(plan.getByTestId('program-room-route')).toHaveCount(0)
})

Then('the check-in should show both routes to {string}', async ({ page }, roomName: string) => {
  const plan = page.getByTestId('program-floor-plan')
  await page.getByTestId(`program-agenda-item-${checkInItem.id}`).click()
  await expect(plan.getByRole('img', { name: `Routes to ${roomName}`, exact: true })).toBeVisible()
  await expect(plan.getByTestId('program-room-route')).toHaveCount(2)
})

// The workshop scenario makes the judge persona staff of the event and of the build session.
const workshopStaffUserId = 'user_judge'
const workshopPath = `${agendaTabPath}&workshop=${buildSessionId}`
const workshopSlides = ['Welcome to the workflow workshop.', 'Step one: open Codex.']
const workshopLink = { title: 'Workflow guide', url: 'https://example.com/workflow-guide' }
const workshopPdf = { name: 'Workflow slides.pdf', title: 'Workflow slides' }

// The staff role is removed after the workshop scenario, also when it fails, so the other scenarios
// see this event without staff.
After('@workshop', async () => {
  const api = await createAuthenticatedApiClient('platform_admin')
  try {
    await api.delete(`${eventPath}/roles/${workshopStaffUserId}`)
  } finally {
    await api.dispose()
  }
})

Given('the build session is a workshop run by a staff member', async ({ request }) => {
  void request
  const api = await createAuthenticatedApiClient('platform_admin')
  try {
    await expect(await api.put(`${eventPath}/roles/${workshopStaffUserId}`, { data: { role: 'staff', isStaff: true } })).toBeOK()
    const response = await api.get(`${eventPath}/program`)
    await expect(response).toBeOK()
    const { data: { program } }: { data: { program: EventProgram } } = await response.json()
    const tracks = program.tracks.map(track => ({
      ...track,
      sessions: track.sessions.map(session =>
        session.id === buildSessionId ? { ...session, staffIds: [workshopStaffUserId] } : session)
    }))
    await expect(await api.put(`${eventPath}/program`, { data: { ...program, tracks } })).toBeOK()
  } finally {
    await api.dispose()
  }
})

When('the staff member opens the workshop page from the session popup', async ({ page }) => {
  await signInAs('judge', page)
  await page.goto(agendaTabPath)
  const sessionCard = page.getByTestId(`program-session-${buildSessionId}`).locator('xpath=..')
  await sessionCard.getByRole('button', { name: 'Details', exact: true }).click()

  const popup = page.getByRole('dialog', { name: 'Build a workflow' })
  await expect(popup.getByTestId('program-session-details-staff')).toContainText('Judge Persona')
  await popup.getByRole('link', { name: 'Open workshop page' }).click()
  await expect(page).toHaveURL(url => url.pathname + url.search === workshopPath)
  await expect(page.getByTestId('deck-page').getByRole('heading', { name: 'Build a workflow' })).toBeVisible()
})

When('the staff member adds two slides, a link and a PDF to the workshop', async ({ page }) => {
  const workshop = page.getByTestId('deck-page')
  await workshop.getByRole('button', { name: 'Edit', exact: true }).click()
  const editor = workshop.getByTestId('deck-editor')
  // A new slide opens in the Markdown editor.
  for (const slide of workshopSlides) {
    await editor.getByRole('button', { name: 'Add slide' }).click()
    await editor.getByTestId('deck-slide-editor').getByRole('textbox').fill(slide)
  }
  await editor.getByRole('button', { name: 'Add link' }).click()
  await editor.getByLabel('Title', { exact: true }).fill(workshopLink.title)
  await editor.getByLabel('Link', { exact: true }).fill(workshopLink.url)
  // An uploaded PDF becomes a material named after the file.
  await editor.getByTestId('deck-file').setInputFiles({
    name: workshopPdf.name,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n%%EOF\n')
  })
  await expect(editor.getByText(workshopPdf.name)).toBeVisible()
  await editor.getByRole('button', { name: 'Save page' }).click()
  await expect(editor).toHaveCount(0)
})

Then('the workshop page should show the slides, the link and the PDF', async ({ page }) => {
  const workshop = page.getByTestId('deck-page')
  await expect(workshop.getByTestId('deck-slide')).toHaveText(workshopSlides)
  await expect(workshop.getByTestId('deck-link').getByRole('link', { name: workshopLink.title }))
    .toHaveAttribute('href', workshopLink.url)
  await expect(workshop.getByTestId('deck-material').getByRole('link', { name: workshopPdf.title }))
    .toHaveAttribute('href', /\/workshops\/bdd-build-session\/files\//u)
})

When('the staff member shows the workshop page in fullscreen', async ({ page }) => {
  await page.getByRole('button', { name: 'Fullscreen', exact: true }).click()
})

// Fullscreen hides the app header, sidebar and footer and the event header with its tabs. The page
// shows one slide at a time, and the arrows and the arrow keys move between the slides.
Then('only the agenda and one slide at a time should be shown until fullscreen ends', async ({ page }) => {
  const agendaTab = page.getByRole('tab', { name: 'Agenda', exact: true })
  const currentSlide = page.getByTestId('deck-page').getByTestId('deck-current-slide')
  await expect(page.getByRole('banner')).toHaveCount(0)
  await expect(agendaTab).toBeHidden()
  await expect(page.getByRole('region', { name: 'Agenda timeline' })).toBeVisible()
  await expect(currentSlide).toHaveText(workshopSlides[0]!)
  await page.getByRole('button', { name: 'Next slide' }).click()
  await expect(currentSlide).toHaveText(workshopSlides[1]!)
  await page.keyboard.press('ArrowLeft')
  await expect(currentSlide).toHaveText(workshopSlides[0]!)

  await page.getByRole('button', { name: 'Leave fullscreen', exact: true }).click()
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(agendaTab).toBeVisible()
})

When('I open the workshop page as a confirmed participant', async ({ page }) => {
  await signInAs('regular_user', page)
  await page.goto(workshopPath)
  await expect(page.getByTestId('deck-page').getByRole('heading', { name: 'Build a workflow' })).toBeVisible()
})

Then('I should see the link and the PDF without an Edit button', async ({ page }) => {
  const workshop = page.getByTestId('deck-page')
  await expect(workshop.getByRole('link', { name: workshopLink.title })).toBeVisible()
  await expect(workshop.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0)

  const pdfHref = await workshop.getByRole('link', { name: workshopPdf.title }).getAttribute('href')
  const pdf = await page.request.get(pdfHref!)
  expect(pdf.status()).toBe(200)
  expect(pdf.headers()['content-type']).toBe('application/pdf')
})
