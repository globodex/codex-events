import { expect, type Page, type Request } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

const { Given, When, Then } = createBdd()

Given('I am on the public homepage', async ({ page }) => {
  await page.goto('/')
})

Then('I should see the hero title {string}', async ({ page }, title: string) => {
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
})

Then('I should see a call to action labeled {string}', async ({ page }, label: string) => {
  await expect(page.getByRole('link', { name: label })).toBeVisible()
})

Then('I should see a public navigation link labeled {string}', async ({ page }, label: string) => {
  await expect(page.getByRole('link', { name: label }).first()).toBeVisible()
})

const claimPath = '/events/fixture/redeem'
const signIns = new WeakMap<Page, Request>()

Given('I open sign-in for an event credit invitation', async ({ page }) => {
  await page.route('**/auth/login?*', (route) => {
    signIns.set(page, route.request())
    return route.fulfill({ contentType: 'text/plain', body: 'Test login' })
  })
  await page.goto('/auth/sign-in?returnTo=' + encodeURIComponent(claimPath))
  await expect(page.getByRole('button', { name: 'Email me a code' })).toBeVisible()
})

When('I start sign-in with {string}', async ({ page }, option: string) => {
  if (option === 'Enter') {
    const email = page.getByLabel('Email address')
    await email.fill('test+claim@example.test')
    await email.press('Enter')
  } else {
    await page.getByRole('button', { name: option }).click()
  }
})

Then('the sign-in form requests {string} and keeps the credit destination', async ({ page }, method: string) => {
  await expect(page).toHaveURL(url => url.pathname === '/auth/login')
  const request = signIns.get(page)!
  const target = new URL(request.url())
  expect(request.method()).toBe('POST')
  expect(request.headers().origin).toBe(target.origin)
  expect(target.searchParams.get('returnTo')).toBe(claimPath)
  expect(request.url()).not.toContain('example.test')
  const fields = new URLSearchParams(request.postData()!)
  expect(fields.get('method')).toBe(method)
  expect(fields.get('email')).toBe(method === 'email' ? 'test+claim@example.test' : '')
})
