import { readFileSync } from 'node:fs'

import { expect, type Page } from '@playwright/test'
import { createBdd } from 'playwright-bdd'
import qrcode from 'qrcode-generator'

import { createAuthenticatedApiClient } from '../support/api-client'
import { openBuilderExtra, openBuilderLevel } from '../support/event-builder.ts'
import { fixtureClaimInvitation, platformFixtureIds } from '../support/platform-fixtures'
import { getStablePersona, parsePersonaKey } from '../support/personas.ts'
import { signInAs } from '../support/session-state.ts'

const { When, Then } = createBdd()
const fixtureSlug = 'simplified-claiming-fixture-event'
const closedFixtureSlug = 'closed-simplified-claiming-fixture-event'
const couponUrl = 'https://chatgpt.com/coupon/bdd-simplified'

async function waitForNuxtHydration(page: Page) {
  await page.waitForFunction(() =>
    typeof window.useNuxtApp === 'function' && window.useNuxtApp().isHydrating === false
  )
}

function getRegularUserEmail() {
  return getStablePersona('regular_user').email
}

async function openClaimingLink(page: Page) {
  await page.route('https://chatgpt.com/coupon/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Coupon redeemed</h1>' })
  })
  await page.goto(`/events/${fixtureSlug}/redeem`)
}

When('I open the simplified claiming link with the saved {string} session', async ({ page }, personaKey: string) => {
  await signInAs(parsePersonaKey(personaKey), page)
  await openClaimingLink(page)
})

When('I open the simplified claiming link again', async ({ page }) => {
  await page.goto(`/events/${fixtureSlug}/redeem`)
})

When('I open the closed simplified claiming link with the saved {string} session', async ({ page }, personaKey: string) => {
  await signInAs(parsePersonaKey(personaKey), page)
  await page.goto(`/events/${closedFixtureSlug}/redeem`)
})

When('I confirm the simplified claim', async ({ page }) => {
  await page.getByRole('button', { name: 'Claim credits' }).click()
})

When('I replace the Luma email with {string}', async ({ page }, lumaEmail: string) => {
  await page.getByRole('button', { name: 'Use another Luma email' }).click()
  await page.getByLabel('Luma email').fill(lumaEmail)
})

When('I restore my saved Luma email', async ({ page }) => {
  await page.getByLabel('Luma email').fill(getRegularUserEmail())
})

When('I open the simplified claiming settings with the saved {string} session', async ({ page }, personaKey: string) => {
  await signInAs(parsePersonaKey(personaKey), page)
  await page.goto(`/admin/events/builder/${fixtureSlug}`)
  await waitForNuxtHydration(page)
  await openBuilderExtra(page, 'credits')
})

Then('I should be redirected to the simplified claiming coupon', async ({ page }) => {
  await expect(page).toHaveURL(couponUrl)
})

Then('I should see my saved Luma email ready to confirm', async ({ page }) => {
  await expect(page).toHaveURL(new RegExp(`/events/${fixtureSlug}/redeem$`))
  await expect(page.getByText(`You checked in with ${getRegularUserEmail()}.`)).toBeVisible()
  await expect(page.getByLabel('Luma email', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Claim credits' })).toBeVisible()
})

Then('I should be able to correct the unmatched Luma email', async ({ page }) => {
  await expect(page.getByText('That email was not found on the Luma attendee list.')).toBeVisible()
  await expect(page.getByLabel('Luma email')).toBeEditable()
  await expect(page.getByLabel('Luma email')).toHaveValue('missing@example.com')
})

Then('I should see that redemption has closed', async ({ page }) => {
  await expect(page).toHaveURL(new RegExp(`/events/${closedFixtureSlug}/redeem$`))
  await expect(page.getByText('Redemption has closed', { exact: true })).toBeVisible()
  await expect(page.getByText('Credits can no longer be claimed for this event.', { exact: true })).toBeVisible()
})

Then('I should see the attendee claiming QR settings', async ({ page }) => {
  const redemptionUrl = new URL(`/events/${fixtureSlug}/redeem`, page.url()).toString()
  const inlinePanel = page.getByTestId('simplified-claiming-settings-panel')

  await expect(page.getByRole('radio', { name: /^Simplified claiming/ })).toBeChecked()
  await expect(inlinePanel).toBeVisible()
  // The setup fits the screen of a phone.
  await page.setViewportSize({ width: 390, height: 844 })
  const narrowPanelBox = await inlinePanel.boundingBox()
  expect(narrowPanelBox).not.toBeNull()
  expect(narrowPanelBox?.x ?? -1).toBeGreaterThanOrEqual(0)
  expect((narrowPanelBox?.x ?? 0) + (narrowPanelBox?.width ?? 391)).toBeLessThanOrEqual(390)
  await expect(page.getByRole('heading', { name: 'Attendee claiming setup' })).toBeVisible()
  await expect(page.getByText('3 of 3 prepared', { exact: true })).toBeVisible()
  await expect(page.getByText(redemptionUrl, { exact: true })).toBeVisible()
  const qr = qrcode(0, 'M')
  qr.addData(redemptionUrl)
  qr.make()
  await expect(page.getByRole('img', { name: 'Redemption QR code' })).toHaveAttribute('src', qr.createDataURL(6, 3))
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin })
  await inlinePanel.getByRole('button', { name: 'Copy link', exact: true }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(redemptionUrl)
  const downloadPromise = page.waitForEvent('download')
  await inlinePanel.getByRole('button', { name: 'Download QR as SVG' }).click()
  const download = await downloadPromise
  expect(readFileSync((await download.path())!, 'utf8')).toBe(qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true }))
  await expect(page.getByRole('button', { name: 'Download QR as SVG' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add giveaway' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Import attendees CSV' })).toBeEnabled()
  await expect(inlinePanel.getByText('Locked', { exact: true })).toHaveCount(0)
  await inlinePanel.getByLabel('Luma guest CSV').setInputFiles({
    name: 'luma.csv', mimeType: 'text/csv', buffer: Buffer.from([
      'email,first_name,last_name,approval_status,checked_in_at',
      'arrived@example.com,A,Guest,approved,2026-07-09T12:00:00Z',
      'absent@example.com,B,Guest,approved,'
    ].join('\n'))
  })
  await expect(inlinePanel.getByText('1 new · 0 already eligible')).toBeVisible()
  await expect(inlinePanel.getByText('2 rows · 1 skipped · 0 duplicates')).toBeVisible()
  await expect(inlinePanel.getByRole('button', { name: 'Import and email' })).toBeEnabled()
  await inlinePanel.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(inlinePanel.getByRole('button', { name: 'Import attendees CSV' })).toBeEnabled()
})

Then('the {string} should see the simplified claiming participant checked in', async ({ page }, personaKey: string) => {
  void page
  const apiClient = await createAuthenticatedApiClient(parsePersonaKey(personaKey))
  try {
    const response = await apiClient.get(
      `/api/events/${platformFixtureIds.simplifiedClaimingEventId}/applications?status=approved&page=1&page_size=100`
    )
    expect(response.ok()).toBe(true)
    const payload = await response.json() as {
      data?: Array<{
        userId?: string
        checkedInAt?: string | null
        checkInSource?: string | null
      }>
    }
    const participant = payload.data?.find(application => application.userId === 'user_regular_user')
    expect(participant).toMatchObject({ checkInSource: 'simplified_claim' })
    expect(participant?.checkedInAt).toBeTruthy()
  } finally {
    await apiClient.dispose()
  }
})

When('I add a code giveaway in the simplified event builder', async ({ page }) => {
  await signInAs('event_admin', page)
  await page.goto(`/admin/events/builder/${fixtureSlug}`)
  await waitForNuxtHydration(page)
  await openBuilderExtra(page, 'credits')
  const manager = page.getByTestId('simplified-giveaways')
  await expect(manager).toBeVisible()
  await manager.getByRole('button', { name: 'Add giveaway', exact: true }).click()
  await manager.getByLabel('Giveaway name', { exact: true }).fill('API credits BDD')
  await expect(manager.getByTestId('giveaway-instructions').getByRole('button', { name: 'bold', exact: true })).toBeVisible()
  await manager.getByTestId('giveaway-instructions').getByRole('textbox').fill('Use **this code** in *billing*.\n\n- [Open billing](https://example.com/billing)')
  await manager.getByLabel('Giveaway CSV', { exact: true }).setInputFiles({ name: 'codes.csv', mimeType: 'text/csv', buffer: Buffer.from('PRIVATE-BDD-CODE-1\nPRIVATE-BDD-CODE-2') })
  await expect(manager.getByRole('status')).toContainText('2 codes detected')
  await manager.getByRole('button', { name: 'Add giveaway', exact: true }).click()
  await expect(manager.getByRole('button', { name: /^API credits BDD/ })).toBeVisible()
})

Then('I should see automatically detected codes and the combined email preview', async ({ page }) => {
  const manager = page.getByTestId('simplified-giveaways')
  await expect(manager.getByText('0 links · 2 codes · 2 available')).toBeVisible()
  await expect(page.getByTestId('event-builder-submit')).toBeVisible()
  await manager.getByRole('button', { name: 'Preview email', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Codex event credit')
  await expect(dialog).toContainText('API credits BDD')
  await expect(dialog.locator('strong')).toContainText('this code')
  await expect(dialog.locator('em')).toContainText('billing')
  await expect(dialog.getByRole('listitem')).toContainText('Open billing')
  await expect(dialog.getByRole('link', { name: 'Open billing' })).toHaveAttribute('href', 'https://example.com/billing')
  await expect(dialog).toContainText('DEMO-ABCD-1234')
  await expect(dialog).not.toContainText('PRIVATE-BDD-CODE')
  await dialog.getByRole('button', { name: 'Close email preview' }).click()
  await expect(dialog).toBeHidden()
  // The tile of the credits counts the codes of every giveaway of the event, and Luma is an
  // extra of its own.
  await page.locator('[data-testid="event-builder-extras-back"]:visible').click()
  await expect(page.getByTestId('event-builder-extra-credits')).toContainText(/\d+ codes/)
  await expect(page.getByTestId('event-builder-extra-luma')).toBeVisible()
})

When('I open a personal invitation to the simplified event', async ({ page }) => {
  await page.goto(`/events/${fixtureSlug}/redeem#invite=${fixtureClaimInvitation}`)
  await expect(page.getByText('Your personal invitation is ready.')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/events/${fixtureSlug}/redeem$`))
  await expect(page.getByLabel('Luma email', { exact: true })).toHaveCount(0)
})

Then('I should see my personal link and code together', async ({ page }) => {
  const link = page.getByRole('link', { name: 'Redeem Codex event credit' })
  await expect(link).toHaveAttribute('href', /^https:\/\/chatgpt.com\/coupon\/bdd-/)
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(page.getByText(/^PRIVATE-BDD-CODE-/)).toBeVisible()
})

When('I open the connected Luma event in the builder', async ({ page }) => {
  await signInAs('event_admin', page)
  await page.goto(`/admin/events/builder/${fixtureSlug}`)
  await waitForNuxtHydration(page)
})

Then('I can edit and cancel the saved Luma connection without losing it', async ({ page }) => {
  // The tile shows the state of the connection before the extra is open.
  await openBuilderLevel(page, 'extras')
  await expect(page.getByTestId('event-builder-extra-luma')).toContainText('Connected')
  const luma = await openBuilderExtra(page, 'luma')
  await expect(luma.getByText('Connected', { exact: true })).toBeVisible()
  await expect(luma.getByText('evt-bdd-simplified', { exact: true })).toBeVisible()
  await expect(luma.getByLabel('Luma API key', { exact: true })).toBeHidden()
  // A saved connection shows the address that Luma sends its updates to.
  await expect(luma.getByTestId('event-builder-luma-webhook')).toContainText(/\/api\/public\/events\/.+\/luma\/webhooks$/)
  await expect(luma.getByRole('button', { name: 'Import existing check-ins' })).toBeEnabled()
  await luma.getByRole('button', { name: 'Change connection' }).click()
  await expect(luma.getByLabel('Luma event ID', { exact: true })).toHaveValue('evt-bdd-simplified')
  await expect(luma.getByLabel('Luma API key', { exact: true })).toHaveValue('bdd-luma-key')
  await luma.getByLabel('Luma event ID', { exact: true }).fill('evt-unsaved')
  await expect(luma.getByRole('button', { name: 'Import existing check-ins' })).toBeHidden()
  await luma.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(luma.getByText('Connected', { exact: true })).toBeVisible()
  await expect(luma.getByText('evt-bdd-simplified', { exact: true })).toBeVisible()
  await expect(luma.getByLabel('Luma API key', { exact: true })).toBeHidden()
  await expect(luma.getByRole('button', { name: 'Import existing check-ins' })).toBeEnabled()
})
