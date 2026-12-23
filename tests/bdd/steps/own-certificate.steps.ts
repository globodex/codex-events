import type { Page } from '@playwright/test'

import { expect } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import { parsePersonaKey } from '../support/personas.ts'
import { signInAs } from '../support/session-state.ts'

const { Given, Then } = createBdd()

function overviewTab(page: Page) {
  return page.locator('#account-tab-panel-overview')
}

function firstOverviewSection(page: Page) {
  return overviewTab(page).locator('> :first-child')
}

Given('I open the completed event {string} as {string}', async ({ page }, eventSlug: string, personaKey: string) => {
  await signInAs(parsePersonaKey(personaKey), page)
  await page.goto(`/account/events/${eventSlug}`)
  // The challenges are the content that could push the certificate down, so they must be there.
  await expect(overviewTab(page).getByText('Ship a Codex skill')).toBeVisible()
})

Then('the Overview tab should start with {string}', async ({ page }, title: string) => {
  await expect(firstOverviewSection(page).getByRole('heading', { name: title })).toBeVisible()
})

Then('I can open my certificate from there', async ({ page }) => {
  await firstOverviewSection(page).getByRole('link', { name: 'View certificate' }).click()
  await expect(page.getByRole('link', { name: 'Download certificate PDF' })).toBeVisible()
})
