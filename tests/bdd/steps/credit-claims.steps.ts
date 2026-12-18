import type { Page } from '@playwright/test'

import { expect } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

const { When, Then } = createBdd()
const redemptionUrl = 'https://credits.example.test/redeem/bdd'

/** The credits card on the Overview tab of the participant's event page. */
function creditsCard(page: Page) {
  return page.getByTestId('participant-credits')
}

/** One credit offer in the credits card. */
function creditOffer(page: Page, offerName: string) {
  return creditsCard(page).locator('article').filter({
    has: page.getByRole('heading', { name: offerName })
  })
}

When('I redeem the credit {string}', async ({ page }, offerName: string) => {
  await page.context().route(redemptionUrl, route => route.fulfill({ body: 'Partner credits' }))
  await creditOffer(page, offerName).getByRole('button', { name: 'Redeem credits' }).click()
})

Then('I should see the code {string} for {string} without a new tab', async ({ page }, code: string, offerName: string) => {
  const offer = creditOffer(page, offerName)

  await expect(offer.getByText(code, { exact: true })).toBeVisible()
  await expect(offer.getByRole('button', { name: 'Copy code' })).toBeVisible()
  expect(page.context().pages()).toHaveLength(1)
})

Then('the redemption page for {string} should open in a new tab', async ({ page }, offerName: string) => {
  const tabUrls = () => page.context().pages().map(tab => tab.url())
  const offer = creditOffer(page, offerName)

  await expect.poll(tabUrls).toContain(redemptionUrl)
  await expect(offer.getByRole('link', { name: 'Open redemption page' })).toBeVisible()
})

Then('I can reopen the redemption page for {string} after a reload', async ({ page }, offerName: string) => {
  await page.reload()
  const link = creditOffer(page, offerName).getByRole('link', { name: 'Open redemption page' })
  await expect(link).toHaveAttribute('target', '_blank')
  expect(page.context().pages()).toHaveLength(2)
  const newTab = page.context().waitForEvent('page')
  await link.click()
  await expect(await newTab).toHaveURL(redemptionUrl)
})

Then('I should see the credit {string} on my event page', async ({ page }, offerName: string) => {
  await expect(creditOffer(page, offerName)).toBeVisible()
})

// Use this step after a step that waits for the next-step card. The card and the credits come
// with the same page data, so missing credits are then really missing.
Then('I should see no credits on my event page', async ({ page }) => {
  await expect(creditsCard(page)).toHaveCount(0)
})

Then('the credit {string} should have no credits left', async ({ page }, offerName: string) => {
  await expect(creditOffer(page, offerName).getByText('No credits left')).toBeVisible()
})

Then('the credit {string} should have no redeem button', async ({ page }, offerName: string) => {
  const offer = creditOffer(page, offerName)

  // The offer is on the page, so a missing claim button is really missing.
  await expect(offer).toBeVisible()
  await expect(offer.getByRole('button', { name: 'Redeem credits' })).toHaveCount(0)
})
