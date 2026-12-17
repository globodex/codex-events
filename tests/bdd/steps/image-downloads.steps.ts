import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { devices, expect, type Page } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import { getBaseUrl } from '../support/personas.ts'
import { signInAs } from '../support/session-state.ts'

const { Then } = createBdd()
const certificate = '/events/e2e-fixture-event/preview?role=mentor&track=Design'
const iphone = { ...devices['iPhone 13'], baseURL: getBaseUrl() }

// Inspect the exact files handed to the operating system without opening a native menu.
async function recordShares(page: Page, cancel = false) {
  return page.evaluateHandle((cancel) => {
    const shares: unknown[] = []
    navigator.canShare = data => data?.files?.length === 1
    navigator.share = async (data = {}) => {
      const file = data.files![0]!
      const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
      shares.push({ keys: Object.keys(data), name: file.name, type: file.type, digest: Array.from(new Uint8Array(digest)) })
      if (cancel) throw new DOMException('Cancelled', 'AbortError')
    }
    return shares
  }, cancel)
}

Then('I can share the original photo and press and hold it if I dismiss the share menu', async ({ browser }) => {
  const phone = await browser.newPage(iphone)
  const original = readFileSync('tests/bdd/fixtures/grace_hopper.jpg')
  const downloads: string[] = []
  phone.on('download', file => downloads.push(file.url()))
  let requests = 0
  await phone.route('**/photos/photo_gallery_pages_*/image?*', (route) => {
    const url = new URL(route.request().url())
    if (!url.searchParams.has('download')) return route.fulfill({ path: 'tests/bdd/fixtures/astronaut.png' })
    requests++
    if (requests > 1) return route.fulfill({ status: 403 })
    return route.fulfill({ contentType: 'image/jpeg', body: original })
  })
  await signInAs('regular_user', phone)
  await phone.goto('/account/events/gallery-pages-fixture-event?tab=gallery')
  const button = phone.getByRole('link', { name: 'Download photo' }).first()
  await expect(button).toHaveAttribute('href', /variant=original.*download=1/)
  const shares = await recordShares(phone, true)
  expect(requests).toBe(0)
  await button.tap()
  const dialog = phone.getByRole('dialog', { name: 'Save to Photos' })
  const image = dialog.getByRole('img')
  await expect(image).toBeVisible()
  expect(await shares.jsonValue()).toEqual([{
    keys: ['files'], name: 'gallery-photo.jpg', type: 'image/jpeg',
    digest: [...createHash('sha256').update(original).digest()]
  }])
  const source = await image.evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    return img.src
  })
  await dialog.getByRole('button', { name: 'Close' }).tap()
  await expect(dialog).toHaveCount(0)
  expect(await phone.evaluate(url => fetch(url).then(() => true, () => false), source)).toBe(false)
  await button.tap()
  await expect(phone.getByText('Unable to load the image. Try again.')).toBeVisible()
  expect(requests).toBe(2)
  expect(await shares.jsonValue()).toHaveLength(1)
  expect(downloads).toEqual([])
  await phone.close()
})

async function openCertificate(page: Page) {
  await page.goto(certificate)
  await page.waitForFunction(() => typeof window.useNuxtApp === 'function' && !window.useNuxtApp().isHydrating)
  return page.getByTestId('certificate-download-image')
}

Then('I can share my certificate image after a slow download and still download the PDF', async ({ browser }) => {
  const phone = await browser.newPage(iphone)
  const button = await openCertificate(phone)
  const shares = await recordShares(phone)
  await phone.evaluate(() => {
    Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } })
  })
  const [response] = await Promise.all([
    phone.waitForResponse('**/certificate.png?role=mentor&track=Design&download=1'),
    button.tap()
  ])
  const png = await response.body()
  const dialog = phone.getByRole('dialog', { name: 'Save to Photos' })
  await expect(dialog).toBeVisible()
  expect(await shares.jsonValue()).toEqual([])
  await dialog.getByRole('button', { name: 'Share' }).tap()
  await expect(dialog).toHaveCount(0)
  expect(await shares.jsonValue()).toEqual([{
    keys: ['files'], name: 'certificate-e2e-fixture-event.png', type: 'image/png',
    digest: [...createHash('sha256').update(png).digest()]
  }])
  const pdf = phone.waitForEvent('download')
  await phone.getByTestId('certificate-download-pdf').tap()
  expect((await pdf).suggestedFilename()).toBe('certificate-e2e-fixture-event.pdf')
  await phone.close()
})

Then('the certificate image downloads directly even when my Android phone supports sharing', async ({ browser }) => {
  const phone = await browser.newPage({ ...devices['Pixel 5'], baseURL: getBaseUrl() })
  const button = await openCertificate(phone)
  const shares = await recordShares(phone)
  const download = phone.waitForEvent('download')
  await button.tap()
  expect((await download).suggestedFilename()).toBe('certificate-e2e-fixture-event.png')
  expect(await shares.jsonValue()).toEqual([])
  await phone.close()
})
