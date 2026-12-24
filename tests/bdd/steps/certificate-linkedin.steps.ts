import type { Page } from '@playwright/test'

import { expect } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

const { Given, When, Then } = createBdd()

async function openLinkedIn(page: Page, linkName: string) {
  const popup = page.waitForEvent('popup')
  await page.getByRole('dialog').getByRole('link', { name: linkName }).click()
  return new URL((await popup).url())
}

Given('I open the certificate page {string}', async ({ page }, path: string) => {
  // The test must not depend on LinkedIn, so an empty page takes its place.
  await page.context().route('https://www.linkedin.com/**', route => route.fulfill({ contentType: 'text/html', body: '' }))
  await page.goto(path)
  await page.waitForLoadState('networkidle')
})

When('I choose {string}', async ({ page }, buttonName: string) => {
  await page.getByRole('button', { name: buttonName }).click()
})

Then('I should be told to skip the post that LinkedIn suggests', async ({ page }) => {
  await expect(page.getByRole('dialog')).toContainText('Choose “Skip” when LinkedIn suggests this post.')
})

Then('{string} should open the LinkedIn form for this certificate', async ({ page }, linkName: string) => {
  const form = await openLinkedIn(page, linkName)
  expect(form.pathname).toBe('/profile/add')
  expect(form.searchParams.get('certUrl')).toBe(page.url())
})

Then('{string} should open a LinkedIn post about this certificate', async ({ page }, linkName: string) => {
  const post = await openLinkedIn(page, linkName)
  expect(post.pathname).toBe('/sharing/share-offsite/')
  expect(post.searchParams.get('url')).toBe(page.url())
})
