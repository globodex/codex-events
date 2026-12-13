import { expect, type Page } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import { personaStorageState } from '../support/session-state'

const { Given, When, Then } = createBdd()

interface EmailConfirmationFixture {
  status: 'unavailable' | 'unverified' | 'verified'
}

const emailConfirmation = new WeakMap<Page, EmailConfirmationFixture>()

Given('I began registering for {string} with the unconfirmed email {string}', async ({ page }, slug: string, email: string) => {
  const [cookie] = personaStorageState('regular_user').cookies
  await page.context().addCookies([{ ...cookie!, value: email }])

  await page.route('**/api/session', async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    if (body.data?.actor?.kind === 'authenticated_identity') {
      body.data.actor.sessionUser.email_verified = false
    }
    await route.fulfill({ response, json: body })
  })

  const confirmation: EmailConfirmationFixture = { status: 'unavailable' }
  emailConfirmation.set(page, confirmation)
  await page.route('**/api/account/email-verification', async (route) => {
    if (confirmation.status === 'unavailable') {
      await route.fulfill({
        status: 503,
        json: { error: { code: 'auth0_email_verification_unavailable', message: 'Try again.' } }
      })
      return
    }
    if (confirmation.status === 'unverified') {
      await route.fulfill({ json: { data: { verified: false } } })
      return
    }
    await route.continue()
  })

  await page.goto(`/events/${slug}/register`)
  const error = page.getByText('Could not check email confirmation')
  await expect(error).toBeVisible()

  confirmation.status = 'unverified'
  await page.getByRole('button', { name: 'Check email confirmation' }).click()
  await expect(error).toHaveCount(0)
  await expect(page.getByText('Confirm your email to finish registration')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'I agree to the Platform Terms.' })).toHaveCount(0)
})

When('I return after confirming my email using {string}', async ({ page }, returnSignal: 'window focus' | 'visibility') => {
  if (returnSignal === 'visibility') await page.setViewportSize({ width: 360, height: 640 })
  // Simulate app and tab switching. Headless Chromium keeps the fixture page focused.
  await page.evaluate((signal) => {
    window.dispatchEvent(new Event('blur'))
    if (signal === 'visibility') {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
    }
  }, returnSignal)

  emailConfirmation.get(page)!.status = 'verified'
  const [response] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/api/account/email-verification'),
    page.evaluate((signal) => {
      if (signal === 'visibility') {
        Reflect.deleteProperty(document, 'visibilityState')
        document.dispatchEvent(new Event('visibilitychange'))
      } else {
        window.dispatchEvent(new Event('focus'))
      }
    }, returnSignal)
  ])
  expect(await response.json()).toEqual({ data: { verified: true } })
  expect(response.headers()['cache-control']).toBe('private, no-store')
})

Then('I can accept the platform terms and continue registering for {string}', async ({ page }, slug: string) => {
  const continueButton = page.getByRole('button', { name: 'Continue', exact: true })
  const privacy = page.getByRole('checkbox', { name: 'I have read the Privacy Policy.' })
  const terms = page.getByRole('checkbox', { name: 'I agree to the Platform Terms.' })
  const policyReader = page.getByRole('region', { name: 'Privacy Policy' })
  const termsReader = page.getByRole('region', { name: 'Platform Terms' })
  await expect(policyReader).toContainText('E2E privacy policy')
  await expect(termsReader).toContainText('E2E platform terms')
  await expect(page.getByText('Version 1', { exact: true })).toHaveCount(2)
  await expect(privacy).not.toBeChecked()
  await expect(terms).not.toBeChecked()

  const policyBounds = await policyReader.boundingBox()
  const termsBounds = await termsReader.boundingBox()
  if (page.viewportSize()!.width === 360) {
    expect(termsBounds!.y).toBeGreaterThan(policyBounds!.y + policyBounds!.height)
  } else {
    expect(termsBounds!.x).toBeGreaterThan(policyBounds!.x + policyBounds!.width)
  }

  await terms.check()
  await policyReader.focus()
  await page.keyboard.press('End')
  await expect(privacy).not.toBeChecked()
  await expect(terms).toBeChecked()
  await continueButton.scrollIntoViewIfNeeded()
  await expect(privacy).toBeInViewport({ ratio: 1 })
  await expect(terms).toBeInViewport({ ratio: 1 })
  await continueButton.click()
  await expect(privacy).toBeFocused()
  await expect(privacy).toHaveAccessibleDescription('Confirm you’ve read the Privacy Policy.')
  await expect(terms).toBeChecked()
  await page.keyboard.press('Space')
  await expect(privacy).toBeChecked()
  await expect(page.getByText('Confirm you’ve read the Privacy Policy.')).toHaveCount(0)
  await continueButton.click()
  await expect(page).toHaveURL(url => url.pathname === `/events/${slug}/register`)
})

const linkReturnTo = '/events/registration-questions-fixture-event/register'
const linkStartRequests = new WeakMap<Page, URLSearchParams>()

Given('I open an event with a second sign-in method', async ({ page }) => {
  const [cookie] = personaStorageState('regular_user').cookies
  await page.context().addCookies([{ ...cookie!, value: 'link-participant@bdd.codex-events.test' }])
  await page.route('**/api/account/email-verification', route => route.fulfill({
    json: { data: { verified: true, originalMethod: 'your password' } }
  }))
  await page.route('**/auth/link/start', async (route) => {
    const request = route.request()
    expect(request.method()).toBe('POST')
    linkStartRequests.set(page, new URLSearchParams(request.postData() ?? ''))
    await route.fulfill({ contentType: 'text/plain', body: 'Synthetic identity provider' })
  })
  await page.goto(linkReturnTo)
})

When('I choose {string} before consent', async ({ page }, button: string) => {
  await expect(page.getByRole('heading', { name: 'Continue to your existing account' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'I agree to the Platform Terms.' })).toHaveCount(0)
  await page.getByRole('button', { name: button }).click()
})

Then('the {string} request includes my original event registration page', async ({ page }, intent: string) => {
  await expect(page).toHaveURL(url => url.pathname === '/auth/link/start')
  expect(linkStartRequests.get(page)?.get('returnTo')).toBe(linkReturnTo)
  expect(linkStartRequests.get(page)?.get('intent')).toBe(intent)
})
