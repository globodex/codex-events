import { expect } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import { createAuthenticatedApiClient } from '../support/api-client.ts'
import { getBaseUrl } from '../support/personas.ts'
import { signInAs } from '../support/session-state.ts'

const { Given, When, Then } = createBdd()
const board = '/account/events/participant-photos-fixture-event?tab=board'
const question = 'Where can I test my demo before the presentations?'
const answer = 'Room 3 is open for rehearsals until 4 pm. Bring your laptop.'
const announcement = 'We’re moving the project showcase to the main hall. Doors open at 4:30 pm.'

Given('I turn on browser alerts for the event board', async ({ page }) => {
  await signInAs('regular_user', page)
  await page.context().grantPermissions(['notifications'])
  // Capture the browser calls without showing desktop alerts or playing audio on the test machine.
  await page.addInitScript(() => {
    ServiceWorkerRegistration.prototype.showNotification = async (_, options) => {
      if (options?.silent) sessionStorage.setItem(String(options.body), String(options.data))
    }
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when) {
      this.disconnect()
      start.call(this, when)
      sessionStorage.setItem('chimes', String(Number(sessionStorage.getItem('chimes')) + 1))
    }
  })
  await page.goto(board)
  await expect(page.getByRole('heading', { name: 'Message board' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'New announcement' })).toHaveCount(0)
  const baseline = page.waitForResponse(response => response.url().endsWith('/api/account/board-notifications'))
  await page.getByRole('button', { name: 'Notify me' }).click()
  expect((await baseline).ok()).toBe(true)
  await page.getByRole('button', { name: 'Sound off' }).click()
  await expect(page.getByRole('button', { name: 'Sound on' })).toBeVisible()
  const restored = page.waitForResponse(response => response.url().endsWith('/api/account/board-notifications'))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sound on' })).toBeVisible()
  expect((await restored).ok()).toBe(true)
})

When('I ask the event team a question', async ({ page }) => {
  await page.getByRole('button', { name: 'Ask a question' }).click()
  await page.getByLabel('Question for the event team').fill(question)
  await page.getByRole('button', { name: 'Post question' }).click()
  await expect(page.getByText(question)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Answer', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Ask a question' }).click()
  await page.getByLabel('Question for the event team').fill('Can we also try the projector?')
})

When('event staff answer it and post an announcement', async ({ browser }) => {
  const staff = await browser.newPage({ baseURL: getBaseUrl() })
  try {
    await signInAs('judge', staff) // Staff at this Build event.
    await staff.goto(board)
    const thread = staff.getByRole('article').filter({ hasText: question })
    await thread.getByRole('button', { name: 'Answer' }).click()
    await staff.getByLabel('Your answer').fill(answer)
    await staff.getByRole('button', { name: 'Post answer' }).click()
    await expect(staff.getByText(answer)).toBeVisible()
    await staff.getByRole('button', { name: 'New announcement' }).click()
    await staff.getByLabel('Announcement', { exact: true }).fill(announcement)
    await staff.getByRole('button', { name: 'Post announcement' }).click()
    await expect(staff.getByText(announcement)).toBeVisible()
  } finally {
    await staff.close()
  }
})

Then('the board and my browser should show the updates without reloading', async ({ page }) => {
  await expect(page.getByText(announcement)).toBeVisible({ timeout: 12_000 })
  await expect(page.getByText(answer)).toBeVisible()
  await expect(page.getByLabel('Question for the event team')).toHaveValue('Can we also try the projector?')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.setViewportSize({ width: 375, height: 812 })
  const panel = page.getByRole('tabpanel', { name: 'Message board' })
  expect(await panel.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('chimes')), { timeout: 10_000 }).toBe('3')
  for (const body of ['The event team answered your question', 'New announcement from the event team']) {
    expect(await page.evaluate(text => sessionStorage.getItem(text), body)).toBe('participant-photos-fixture-event')
  }
})

Then('I can mute and stop the alerts for this event', async ({ page }) => {
  await page.getByRole('button', { name: 'Sound on' }).click()
  await expect(page.getByRole('button', { name: 'Sound off' })).toBeVisible()
  await page.getByRole('tab', { name: 'Overview', exact: true }).click()
  await expect(page.getByRole('tabpanel', { name: 'Overview' })).toBeVisible()
  await page.evaluate(() => sessionStorage.removeItem('New announcement from the event team'))
  const staff = await createAuthenticatedApiClient('judge')
  try {
    const result = await staff.post('/api/account/events/participant-photos-fixture-event/board', {
      data: { kind: 'announcement', body: 'The main hall is now open.' }
    })
    expect(result.ok()).toBe(true)
  } finally {
    await staff.dispose()
  }
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('New announcement from the event team')),
    { timeout: 12_000 }).toBe('participant-photos-fixture-event')
  expect(await page.evaluate(() => sessionStorage.getItem('chimes'))).toBe('3')
  await page.getByRole('tab', { name: 'Message board' }).click()
  await page.getByRole('button', { name: 'Notifications on' }).click()
  await expect(page.getByRole('button', { name: 'Notify me' })).toBeVisible()
})
