import type { Browser, Locator, Page, Request } from '@playwright/test'

import { readFileSync } from 'node:fs'
import { devices, expect } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import { openBuilderExtra } from '../support/event-builder.ts'
import { holdBrowserGet } from '../support/hold-browser-get.ts'
import { getBaseUrl, parsePersonaKey, type StablePersonaKey } from '../support/personas.ts'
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

/** The Gallery tab of the event page. */
function gallery(page: Page) {
  return page.getByRole('tabpanel', { name: 'Gallery' })
}

/** The filter button of one photo list of the gallery, for example "From participants". Its name ends with the size of the list. */
function photoListButton(page: Page, listName: string) {
  return gallery(page).getByRole('button', { name: new RegExp(`^${listName} \\d+$`) })
}

/** Every photo of the list on screen. The gallery of the fixture event starts without photos. */
function listedPhotos(page: Page) {
  return gallery(page).locator('article')
}

/** One photo of the list on screen, found by its file name. Only the people who manage the gallery see file names. */
function listedPhoto(page: Page, fileName: string) {
  return listedPhotos(page).filter({ hasText: fileName })
}

/** The link on a listed photo that opens it in the photo viewer. */
function photoLink(photo: Locator) {
  return photo.getByRole('link', { name: 'Open photo' })
}

/** One photo of the event team, found by its file name. The gallery opens with the photos of the event team for the people who manage it. */
function eventTeamPhoto(page: Page, fileName: string) {
  return listedPhoto(page, fileName)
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
    gallery(page).getByRole('button', { name: 'Add photos' }).click()
  ])

  await fileChooser.setFiles(photoFile(fileName))
})

Then('I should see my photo in the list {string}', async ({ page }, listName: string) => {
  await expect(photoListButton(page, listName)).toHaveAttribute('aria-pressed', 'true')
  // A participant sees no file name, so the one photo of the list is the photo they just added.
  await expect(listedPhotos(page).getByRole('img')).toHaveCount(1)
})

// This step signs the browser in as event staff.
When('event staff hide the photo {string} in the gallery of {string}', async ({ page }, fileName: string, eventSlug: string) => {
  await signInAs(eventStaffPersona, page)
  await page.goto(`/account/events/${eventSlug}?tab=gallery`)
  await photoListButton(page, 'From participants').click()

  const photo = listedPhoto(page, fileName)

  // Event staff see who added a participant photo.
  await expect(photo.getByText('Added by')).toBeVisible()
  await photo.getByRole('button', { name: 'Hide' }).click()
  await expect(photo.getByText('Hidden', { exact: true })).toBeVisible()
})

// This step signs the browser in as the given persona.
Then('the gallery of {string} should show no participant photos to {string}', async ({ page }, eventSlug: string, personaKey: string) => {
  await signInAs(parsePersonaKey(personaKey), page)
  await page.goto(`/account/events/${eventSlug}?tab=gallery`)

  // The list from participants is offered to this person because they can add photos. It is empty.
  await photoListButton(page, 'From participants').click()
  await expect(photoListButton(page, 'From participants')).toHaveAttribute('aria-pressed', 'true')
  await expect(gallery(page).getByRole('button', { name: 'Add photos' })).toBeVisible()
  await expect(listedPhotos(page)).toHaveCount(0)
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

// The photos of this fixture event have no files, so the step answers every picture request itself.
// This step signs the browser in as event staff.
Given('I open the gallery of {string} as event staff', async ({ page }, eventSlug: string) => {
  await page.route(/\/photos\/[^/]+\/image\?variant=/, route =>
    route.fulfill({ status: 200, contentType: 'image/png', body: png })
  )
  await signInAs(eventStaffPersona, page)
  await page.goto(`/account/events/${eventSlug}?tab=gallery`)
})

// The filter button of the list shows the size of the whole list. The page holds its first photos.
Then('the gallery should list {int} of its {int} photos', async ({ page }, listedCount: number, listSize: number) => {
  await expect(gallery(page).getByRole('button', { name: `All ${listSize}`, exact: true })).toBeVisible()
  await expect(listedPhotos(page)).toHaveCount(listedCount)
})

When('I go to the end of the photo list', async ({ page }) => {
  await listedPhotos(page).last().scrollIntoViewIfNeeded()
})

// Nearing the end of a list asks for one step of photos. The step waits a moment to see that no
// second step follows by itself.
Then('the gallery should list {int} photos, one step more', async ({ page }, listedCount: number) => {
  await expect(listedPhotos(page)).toHaveCount(listedCount)
  await page.waitForTimeout(1000)
  await expect(listedPhotos(page)).toHaveCount(listedCount)
})

// A click of the test would first scroll the photo into view, and the page would then load the next
// photos by itself. The step sends the click without scrolling, so only the photo viewer can ask
// for them.
When('I open the photo {string} in the photo viewer', async ({ page }, fileName: string) => {
  await photoLink(listedPhoto(page, fileName)).dispatchEvent('click')
  await expect(page.locator('.pswp__counter')).toBeVisible()
})

// The arrow is switched off at the last loaded photo. The click waits until the next photos have arrived.
When('I go to the next photo in the photo viewer', async ({ page }) => {
  await page.locator('.pswp__button--arrow--next').click()
})

// The viewer adds the full photo and starts listening for Escape after the opening animation.
function openPicture(page: Page) {
  return page.locator('.pswp__item[aria-hidden="false"] img:not(.pswp__img--placeholder)')
}

Then('the photo viewer should show the photo {string} as photo {int} of {int}', async ({ page }, fileName: string, photoNumber: number, listSize: number) => {
  const photoAddress = await photoLink(listedPhoto(page, fileName)).evaluate((link: HTMLAnchorElement) => link.href)

  await expect(page.locator('.pswp__counter')).toHaveText(`${photoNumber} / ${listSize}`)
  await expect(openPicture(page)).toHaveJSProperty('src', photoAddress)
})

/** Where a listed photo stands on the page, in px from the first photo of the list. The first photo is the top left corner of the mosaic. */
async function placeInMosaic(page: Page, fileName: string) {
  const photo = (await listedPhoto(page, fileName).boundingBox())!
  const firstPhoto = (await listedPhotos(page).first().boundingBox())!

  return { left: Math.round(photo.x - firstPhoto.x), top: Math.round(photo.y - firstPhoto.y) }
}

// In a mosaic the next photo goes under the shortest column. It does not wait in a new row until
// the tallest photo of the row above has ended.
Then('the photo {string} should start before the taller photo {string} next to it ends', async ({ page }, fileName: string, tallerFileName: string) => {
  const photo = (await listedPhoto(page, fileName).boundingBox())!
  const tallerPhoto = (await listedPhoto(page, tallerFileName).boundingBox())!

  expect(photo.x).not.toBe(tallerPhoto.x)
  expect(photo.y).toBeGreaterThan(tallerPhoto.y)
  expect(photo.y).toBeLessThan(tallerPhoto.y + tallerPhoto.height)
})

Then('the photo {string} should keep its place when more photos of the list are loaded', async ({ page }, fileName: string) => {
  const placeBefore = await placeInMosaic(page, fileName)
  const loadedBefore = await listedPhotos(page).count()

  await listedPhotos(page).last().scrollIntoViewIfNeeded()
  await expect(listedPhotos(page)).not.toHaveCount(loadedBefore)

  expect(await placeInMosaic(page, fileName)).toEqual(placeBefore)
})

/** Opens the gallery of an event in a phone browser as the given persona and counts the columns of its photo mosaic. */
async function countPhotoColumnsOnPhone(browser: Browser, persona: StablePersonaKey, eventSlug: string) {
  const phoneBrowser = await browser.newContext({ ...devices['iPhone 13'], baseURL: getBaseUrl() })
  const phone = await phoneBrowser.newPage()

  await signInAs(persona, phone)
  await phone.goto(`/account/events/${eventSlug}?tab=gallery`)
  await expect(listedPhotos(phone).nth(1)).toBeVisible()

  // Photos of one column start at the same distance from the left edge.
  const leftEdges = await listedPhotos(phone).evaluateAll(photos => photos.map(photo => Math.round(photo.getBoundingClientRect().left)))

  await phoneBrowser.close()

  return new Set(leftEdges).size
}

// A participant has pictures without controls, so two of them fit next to each other on a phone.
Then('a participant should see {int} photo column(s) in the gallery of {string} on a phone', async ({ browser }, columnCount: number, eventSlug: string) => {
  expect(await countPhotoColumnsOnPhone(browser, 'regular_user', eventSlug)).toBe(columnCount)
})

// Event staff have a line of controls under every picture, which needs the width of a phone.
Then('event staff should see {int} photo column(s) in the gallery of {string} on a phone', async ({ browser }, columnCount: number, eventSlug: string) => {
  expect(await countPhotoColumnsOnPhone(browser, eventStaffPersona, eventSlug)).toBe(columnCount)
})

const galleryPath = '/account/events/gallery-pages-fixture-event?tab=gallery'
const galleryImage = '**/photos/photo_gallery_pages_*/image?*'
const selfiePhoto = 'tests/bdd/fixtures/grace_hopper.jpg'
const otherPhoto = 'tests/bdd/fixtures/astronaut.png'

// Exercise the real models on two public domain portraits, with the selfie at a different scale.
async function groupPhoto(page: Page) {
  const sources = [
    `data:image/png;base64,${readFileSync(otherPhoto, 'base64')}`,
    `data:image/jpeg;base64,${readFileSync(selfiePhoto, 'base64')}`
  ]
  const jpeg = await page.evaluate(async (photos) => {
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 360
    for (const [index, src] of photos.entries()) {
      const image = new Image()
      image.src = src
      await image.decode()
      canvas.getContext('2d')!.drawImage(image, index * 360, 0, 360, 360)
    }
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1]!
  }, sources)
  return { name: 'group.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') }
}

async function openGalleryForSearch(page: Page, persona: StablePersonaKey) {
  const group = await groupPhoto(page)
  await page.route(galleryImage, (route) => {
    const url = route.request().url()
    if (/_(130|participant|hidden)\/image/.test(url)) {
      return route.fulfill({ contentType: group.mimeType, body: group.buffer })
    }
    if (url.includes('_001/image')) return route.fulfill({ path: otherPhoto })
    return route.fulfill({ contentType: 'image/png', body: png })
  })
  await signInAs(persona, page)
  const response = await page.goto(galleryPath)
  expect(response?.headers()['permissions-policy']).toBe('camera=(self), microphone=(), geolocation=()')
  await gallery(page).getByRole('button', { name: 'Find me in photos' }).click()
}

Given('I open a long gallery with a group photo as a participant', ({ page }) =>
  openGalleryForSearch(page, 'regular_user'))

Given('I open a long gallery with a group photo as event staff', ({ page }) =>
  openGalleryForSearch(page, eventStaffPersona))

Given('my browser has an incompatible face pattern for this event', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('keyval-store')
    request.onupgradeneeded = () => request.result.createObjectStore('keyval')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const tx = request.result.transaction('keyval', 'readwrite')
      const key = ['gallery-face', 'user_regular_user', 'event_e2e_gallery_pages_fixture']
      tx.objectStore('keyval').put(new Float32Array(128), key)
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      request.result.close()
    }
  }))
})

Then('the gallery asks me for a new selfie', async ({ page }) => {
  await expect(gallery(page).getByRole('heading', { name: /new selfie/ })).toBeVisible()
  await expect(gallery(page).getByRole('button', { name: 'Forget my face' })).toHaveCount(0)
})

Then('I can search with my new face after reloading the gallery', async ({ page }) => {
  await page.reload()
  await gallery(page).getByRole('button', { name: 'Photos of me' }).click()
  await expect(listedPhotos(page)).toHaveCount(2, { timeout: 20_000 })
})

When('the camera is unavailable and I choose a selfie on this device', async ({ page }) => {
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await gallery(page).getByRole('button', { name: 'Use camera' }).click()
  await expect(gallery(page).getByRole('alert')).toContainText('camera access')
  const picker = page.waitForEvent('filechooser')
  await gallery(page).getByRole('button', { name: 'Choose photo' }).click()
  await (await picker).setFiles(selfiePhoto)
})

Then('I see my possible matches from both photo lists without sending my selfie or results', async ({ page }) => {
  const requests: Request[] = []
  const record = (request: Request) => requests.push(request)
  page.on('request', record)
  await gallery(page).getByRole('button', { name: 'Save and search' }).click()
  await expect(gallery(page).getByText(/Possible matches/)).toBeVisible({ timeout: 20_000 })
  await expect(listedPhotos(page)).toHaveCount(2)
  await expect(photoLink(listedPhotos(page).first())).toHaveAttribute('data-photoswipe-photo', 'photo_gallery_pages_130')
  await expect(photoLink(listedPhotos(page).last())).toHaveAttribute('data-photoswipe-photo', 'photo_gallery_pages_participant')
  await expect(listedPhotos(page).first().getByRole('img')).toHaveAttribute('src', /^blob:/)
  page.off('request', record)
  const reads = requests.filter(r => r.url().startsWith('http'))
  expect(reads.every(r => r.method() === 'GET' && new URL(r.url()).origin === getBaseUrl())).toBe(true)
  const api = reads.map(r => r.url()).filter(url => url.includes('/api/') && !url.includes('/_nuxt_icon/'))
  expect(api.filter(url => url.includes('/photos?page='))).toHaveLength(2)
  expect(api.some(url => url.includes('photo_gallery_pages_hidden'))).toBe(false)
  expect(api.filter(url => url.endsWith('/image?variant=preview&v=1'))).toHaveLength(131)
  expect(api).toHaveLength(133)
  await photoLink(listedPhotos(page).first()).click()
  await expect(page.locator('.pswp__counter')).toHaveText('1 / 2')
  await expect(openPicture(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

Then('only my account in this event remembers my face', async ({ page }) => {
  await page.goto('/account/events/participant-photos-fixture-event?tab=gallery')
  await expect(gallery(page).getByRole('button', { name: 'Find me in photos' })).toBeVisible()
  await signInAs('event_admin', page)
  await page.goto(galleryPath)
  await expect(gallery(page).getByRole('button', { name: 'Find me in photos' })).toBeVisible()
  await signInAs(eventStaffPersona, page)
  await page.reload()
  await expect(gallery(page).getByRole('button', { name: 'Add photos' })).toBeVisible()
  await expect(gallery(page).getByRole('button', { name: 'Find me in photos' })).toBeVisible()
  await signInAs('regular_user', page)
  await page.reload()
  await expect(gallery(page).getByRole('button', { name: 'Photos of me' })).toHaveAttribute('aria-pressed', 'false')
})

Then('I can manage photos again when I leave my private matches', async ({ page }) => {
  const panel = gallery(page)
  const add = panel.getByRole('button', { name: 'Add photos' })
  const remove = panel.getByRole('button', { name: 'Delete photo' })
  await expect(add).toHaveCount(0)
  await expect(remove).toHaveCount(0)
  await expect(panel.getByRole('switch')).toHaveCount(0)
  await photoListButton(page, 'From participants').click()
  await expect(listedPhoto(page, 'hidden.jpg').getByText('Hidden', { exact: true })).toBeVisible()
  await expect(add).toBeVisible()
  await expect(remove.first()).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Photos of me' })).toHaveAttribute('aria-pressed', 'false')
})

Then('I can stop a search and forget my face', async ({ page }) => {
  const held = await holdBrowserGet(page, '**/photos?page=1&page_size=100')
  await gallery(page).getByRole('button', { name: 'Photos of me' }).click()
  const route = await held.first
  await gallery(page).getByRole('button', { name: 'Stop search' }).click()
  await route.abort()
  await expect(photoListButton(page, 'All photos')).toHaveAttribute('aria-pressed', 'true')
  await gallery(page).getByRole('button', { name: 'Forget my face' }).click()
  await expect(gallery(page).getByRole('button', { name: 'Find me in photos' })).toBeVisible()
  await page.reload()
  await expect(gallery(page).getByRole('button', { name: 'Find me in photos' })).toBeVisible()
})

When('I choose pictures with no face or several faces', async ({ page }) => {
  for (const [file, problem] of [[photoFile('blank.png'), /clear face/], [await groupPhoto(page), /more than one face/]] as const) {
    await gallery(page).getByLabel('Choose a selfie').setInputFiles(file)
    await gallery(page).getByRole('button', { name: 'Save and search' }).click()
    await expect(gallery(page).getByRole('alert')).toHaveText(problem, { timeout: 10_000 })
    await expect(gallery(page).getByRole('button', { name: 'Forget my face' })).toHaveCount(0)
  }
})

Then('I can take a selfie instead and the camera stops', async ({ page }) => {
  await page.evaluate(async (source) => {
    const image = new Image()
    image.src = 'data:image/jpeg;base64,' + source
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 400
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(10)
      function draw() {
        if (!stream.active) return
        canvas.getContext('2d')!.drawImage(image, 0, 0, 400, 400)
        requestAnimationFrame(draw)
      }
      draw()
      return stream
    }
  }, readFileSync(selfiePhoto, 'base64'))
  await gallery(page).getByRole('button', { name: 'Use camera' }).click()
  const capture = gallery(page).getByRole('button', { name: 'Take selfie' })
  await expect(capture).toBeEnabled()
  const track = await gallery(page).locator('video').evaluateHandle(video => (video.srcObject as MediaStream).getVideoTracks()[0]!)
  await capture.click()
  await expect(gallery(page).getByRole('img', { name: 'Your selected selfie' })).toBeVisible()
  expect(await track.evaluate(camera => camera.readyState)).toBe('ended')
})

Then('I see an empty result when no photos match', async ({ page }) => {
  await page.route('**/photos/photo_gallery_pages_13*/image?*', route => route.fulfill({ path: otherPhoto }))
  await page.route('**/photos/photo_gallery_pages_participant/image?*', route => route.fulfill({ path: otherPhoto }))
  await gallery(page).getByRole('button', { name: 'Save and search' }).click()
  await expect(gallery(page).getByText(/No likely matches/)).toBeVisible({ timeout: 20_000 })
  await expect(listedPhotos(page)).toHaveCount(0)
})

Then('a failed search tells me when no previews could be checked', async ({ page }) => {
  await page.route(galleryImage, route => route.fulfill({ status: 404 }))
  await gallery(page).getByRole('button', { name: 'Search again' }).click()
  await expect(gallery(page).getByRole('alert')).toContainText('Couldn’t open any photo previews', { timeout: 10_000 })
  await expect(gallery(page).getByText(/No likely matches/)).toHaveCount(0)
})
