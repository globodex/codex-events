import type { Page } from '@playwright/test'

import { devices, expect } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import { openBuilderExtra } from '../support/event-builder.ts'
import { holdBrowserGet } from '../support/hold-browser-get.ts'
import { getBaseUrl, parsePersonaKey } from '../support/personas.ts'
import { signInAs } from '../support/session-state.ts'

const { Given, When, Then } = createBdd()

// The fixtures make the judge persona event staff of the participant photos fixture event.
const eventStaffPersona = 'judge'

/** A PNG image of one pixel. */
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==',
  'base64'
)

/**
 * The upload file for a photo of the given name. The gallery leaves out a file whose content it
 * already holds, so every file gets other bytes: its name stands after the end of the picture,
 * where a picture reader does not look.
 */
function photoFile(fileName: string) {
  return { name: fileName, mimeType: 'image/png', buffer: Buffer.concat([png, Buffer.from(fileName)]) }
}

/** The gallery section with the photos that participants added. */
function participantPhotoSection(page: Page) {
  return page.getByTestId('event-gallery-group-participants')
}

/** Every photo in that section. The gallery of the fixture event starts without photos. */
function participantPhotos(page: Page) {
  return participantPhotoSection(page).locator('article')
}

/** One photo in that section, found by its file name. Only the people who manage the gallery see file names. */
function participantPhoto(page: Page, fileName: string) {
  return participantPhotos(page).filter({ hasText: fileName })
}

/** One photo of the event team, found by its file name. Only the people who manage the gallery see file names. */
function eventTeamPhoto(page: Page, fileName: string) {
  return page.getByTestId('event-gallery-group-event-team').locator('article').filter({ hasText: fileName })
}

/**
 * Makes the next requests for the preview of one photo fail, then opens the gallery again.
 * After `times` failed requests the browser gets a picture again. Returns how many requests failed so far.
 */
async function failPreviewOfEventTeamPhoto(page: Page, fileName: string, times: number) {
  const previewAddress = await eventTeamPhoto(page, fileName).getByRole('img').getAttribute('src')
  let failedRequests = 0

  await page.unrouteAll({ behavior: 'wait' })
  await page.route(url => url.pathname + url.search === previewAddress, async (route) => {
    if (failedRequests < times) {
      failedRequests += 1
      await route.fulfill({ status: 500 })
      return
    }

    await route.fulfill({ status: 200, contentType: 'image/png', body: png })
  })
  await page.reload()

  return () => failedRequests
}

/** The browser shows the one-pixel picture that `failPreviewOfEventTeamPhoto` answers with after the failures. */
async function expectEventTeamPhotoLoaded(page: Page, fileName: string) {
  await expect(eventTeamPhoto(page, fileName).getByRole('img')).toHaveJSProperty('naturalWidth', 1, { timeout: 15_000 })
}

/** Opens the extra "Photos" of the event builder and returns the checkbox that lets participants add photos. */
async function participantPhotosCheckbox(page: Page) {
  return (await openBuilderExtra(page, 'photos')).getByLabel('Participants can add photos to the gallery')
}

When('I add the photo {string} to the gallery', async ({ page }, fileName: string) => {
  await expect(page).toHaveURL(/tab=gallery/)

  const [fileChooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    participantPhotoSection(page).getByRole('button', { name: 'Add photos' }).click()
  ])

  await fileChooser.setFiles(photoFile(fileName))
})

Then('I should see my photo under {string}', async ({ page }, sectionTitle: string) => {
  await expect(participantPhotoSection(page).getByRole('heading', { name: sectionTitle })).toBeVisible()
  // A participant sees no file name, so the one photo of the section is the photo they just added.
  await expect(participantPhotos(page).getByRole('img')).toHaveCount(1)
})

// This step signs the browser in as event staff.
When('event staff hide the photo {string} in the gallery of {string}', async ({ page }, fileName: string, eventSlug: string) => {
  await signInAs(eventStaffPersona, page)
  await page.goto(`/account/events/${eventSlug}?tab=gallery`)

  const photo = participantPhoto(page, fileName)

  // Event staff see who added a participant photo.
  await expect(photo.getByText('Added by')).toBeVisible()
  await photo.getByRole('button', { name: 'Hide' }).click()
  await expect(photo.getByText('Hidden', { exact: true })).toBeVisible()
})

// This step signs the browser in as the given persona.
Then('the gallery of {string} should show no participant photos to {string}', async ({ page }, eventSlug: string, personaKey: string) => {
  await signInAs(parsePersonaKey(personaKey), page)
  await page.goto(`/account/events/${eventSlug}?tab=gallery`)

  // The upload action shows that the gallery has its data, so a missing photo is really missing.
  await expect(participantPhotoSection(page).getByRole('button', { name: 'Add photos' })).toBeVisible()
  await expect(participantPhotos(page)).toHaveCount(0)
})

When('I let participants add photos to the gallery', async ({ page }) => {
  await (await participantPhotosCheckbox(page)).check()
})

Then('the builder should still let participants add photos after a reload', async ({ page }) => {
  await page.reload()
  await page.waitForFunction(() =>
    typeof window.useNuxtApp === 'function' && window.useNuxtApp().isHydrating === false
  )

  await expect(await participantPhotosCheckbox(page)).toBeChecked()
  // The tile of the extra shows that photos are on.
  await page.locator('[data-testid="event-builder-extras-back"]:visible').click()
  await expect(page.getByTestId('event-builder-extra-photos')).toContainText('On')
})

When('I open the gallery while its photos are loading', async ({ page }) => {
  const read = await holdBrowserGet(page, '**/api/account/events/participant-photos-fixture-event/gallery*')
  await page.getByTestId('account-event-next-step').getByRole('link', { name: 'Gallery' }).click()
  const request = await read.first
  const gallery = page.getByRole('tabpanel', { name: 'Gallery' })
  await expect(gallery.getByRole('heading', { name: 'Gallery', exact: true })).toBeVisible()
  await expect(gallery.getByText('0 photos', { exact: true })).toHaveCount(0)
  await request.fulfill({ status: 503, json: { message: 'Photos unavailable' } })
})

Then('a failed gallery request should show an error without an empty photo count', async ({ page }) => {
  const gallery = page.getByRole('tabpanel', { name: 'Gallery' })
  await expect(gallery.getByText('Unable to load the gallery')).toBeVisible()
  await expect(gallery.getByText('0 photos', { exact: true })).toHaveCount(0)
  await expect(gallery.getByText('No gallery photos yet')).toHaveCount(0)
})

// This step signs the browser in as event staff. Their photo is a photo of the event team.
Given('event staff add the photo {string} to the gallery of {string}', async ({ page }, fileName: string, eventSlug: string) => {
  await signInAs(eventStaffPersona, page)
  await page.goto(`/account/events/${eventSlug}?tab=gallery`)

  const [fileChooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('tabpanel', { name: 'Gallery' }).getByRole('button', { name: 'Add photos' }).click()
  ])

  await fileChooser.setFiles(photoFile(fileName))
  await expect(eventTeamPhoto(page, fileName)).toBeVisible()
})

// The gallery waits two to three seconds before it asks for a failed preview again.
When('the preview of the photo {string} fails once', async ({ page }, fileName: string) => {
  await failPreviewOfEventTeamPhoto(page, fileName, 1)
})

Then('the gallery should show the photo {string}', async ({ page }, fileName: string) => {
  await expectEventTeamPhotoLoaded(page, fileName)
})

// The gallery asks for a failed preview three more times, with pauses of up to nine seconds.
// The test does not wait for them: it moves the clock of the browser over each pause.
When('the preview of the photo {string} fails until the gallery stops asking for it', async ({ page }, fileName: string) => {
  const automaticTries = 3

  await page.clock.install()
  const failedRequests = await failPreviewOfEventTeamPhoto(page, fileName, 1 + automaticTries)
  const picture = eventTeamPhoto(page, fileName).getByRole('img')

  for (let failedTries = 1; failedTries <= automaticTries; failedTries++) {
    // The gallery removes the picture while it pauses. Then the pause has started and can be skipped.
    await expect.poll(failedRequests).toBe(failedTries)
    await expect(picture).toHaveCount(0)
    await page.clock.fastForward(10_000)
  }
})

Then('I should be able to try the photo {string} again', async ({ page }, fileName: string) => {
  const photo = eventTeamPhoto(page, fileName)

  await expect(photo.getByText('Photo did not load')).toBeVisible()
  await photo.getByRole('button', { name: 'Try again' }).click()
  await expectEventTeamPhotoLoaded(page, fileName)
})

// A phone has a touch screen. The photo viewer hides its arrows on touch screens, and the gallery
// shows them there again (`EventGalleryPanel.vue`), so the step opens the gallery in a phone browser.
Then('the photo viewer of {string} should lead from one photo to the next on a phone', async ({ browser }, eventSlug: string) => {
  const phoneBrowser = await browser.newContext({ ...devices['iPhone 13'], baseURL: getBaseUrl() })
  const phone = await phoneBrowser.newPage()
  const photoNumber = phone.locator('.pswp__counter')

  await signInAs(eventStaffPersona, phone)
  await phone.goto(`/account/events/${eventSlug}?tab=gallery`)
  await phone.getByRole('link', { name: 'Open photo' }).first().tap()
  await expect(photoNumber).toHaveText(/^1 \//)

  await phone.locator('.pswp__button--arrow--next').tap()
  await expect(photoNumber).toHaveText(/^2 \//)

  await phoneBrowser.close()
})

Then('the gallery should hold the photo {string} once and say that it was already there', async ({ page }, fileName: string) => {
  await expect(page.getByText('This photo is already in the gallery.')).toBeVisible()
  await expect(eventTeamPhoto(page, fileName)).toHaveCount(1)
})

// The page asks the running server for the picture once more and reads the two headers that say
// who may keep it. `cache: 'reload'` makes the browser ask the server and not use its own copy.
// `image.src` is the address from the page. `currentSrc` is still empty while the picture loads.
Then('the browser may keep the picture of the photo {string} for one day, and Cloudflare may not', async ({ page }, fileName: string) => {
  const mayKeep = await eventTeamPhoto(page, fileName).getByRole('img').evaluate(async (image: HTMLImageElement) => {
    const response = await fetch(image.src, { cache: 'reload' })

    return {
      browser: response.headers.get('cache-control'),
      cloudflare: response.headers.get('cloudflare-cdn-cache-control')
    }
  })

  expect(mayKeep).toEqual({
    browser: 'private, max-age=86400, immutable',
    cloudflare: 'private, no-store'
  })
})
