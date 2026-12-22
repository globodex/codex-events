import type { Page } from '@playwright/test'

import { expect } from '@playwright/test'
import { createBdd } from 'playwright-bdd'

import { openBuilderLevel } from '../support/event-builder.ts'
import { parsePersonaKey } from '../support/personas.ts'
import { signInAs } from '../support/session-state.ts'

const { Given, When, Then } = createBdd()

// The fixtures make the event admin persona the event admin of both registration questions fixture events.
const eventAdminPersona = 'event_admin'

async function waitForNuxtHydration(page: Page) {
  await page.waitForFunction(() =>
    typeof window.useNuxtApp === 'function' && window.useNuxtApp().isHydrating === false
  )
}

/**
 * The question editor on the Registration level of the event builder. The builder keeps visited
 * levels on the page and hides them, so the visible editor is the one of the open level.
 */
async function registrationQuestionEditor(page: Page) {
  await openBuilderLevel(page, 'registration')

  return page.locator('[data-testid="custom-question-editor"]:visible')
}

/** The field of a question. Its label holds the question and, for a required one, the badge "Required". */
function requiredQuestion(page: Page, question: string) {
  return page.getByLabel(question)
}

Given('I open the registration form of {string} as {string}', async ({ page }, eventSlug: string, personaKey: string) => {
  await signInAs(parsePersonaKey(personaKey), page)
  await page.goto(`/events/${eventSlug}/register`)
  await waitForNuxtHydration(page)
  await expect(page.getByRole('heading', { name: 'Your application' })).toBeVisible()
})

// The fixture event approves registrations automatically, so the button says "Register".
When('I fill in my name and send my registration', async ({ page }) => {
  await page.getByRole('textbox', { name: /First name/ }).fill('Regular')
  await page.getByRole('textbox', { name: /Family name/ }).fill('User')
  await page.getByRole('button', { name: 'Register', exact: true }).click()
})

Then('I should be asked to answer the question {string}', async ({ page }, question: string) => {
  // The error stands in the field of the question; other unanswered questions show their own.
  const field = page.locator('[data-registration-field]', { has: page.getByText(question, { exact: true }) })

  await expect(requiredQuestion(page, question)).toBeFocused()
  await expect(field.getByText('Answer this required question before submitting.')).toBeVisible()
})

When('I answer the question {string} with {string}', async ({ page }, question: string, answer: string) => {
  await requiredQuestion(page, question).fill(answer)
})

// A multiple-choice question is a group of checkboxes named by the question.
When('I tick {string} and {string} for {string}', async ({ page }, first: string, second: string, question: string) => {
  const choices = page.getByRole('group', { name: question })

  await choices.getByRole('checkbox', { name: first }).check()
  await choices.getByRole('checkbox', { name: second }).check()
})

When('I agree to the event terms on my phone and miss the attendance checkbox', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const register = page.getByRole('button', { name: 'Register', exact: true })
  const group = page.getByRole('group', { name: /Required confirmations/ })
  // The height of the group depends on the system font, so center the group and not the button below it.
  await group.evaluate(element => element.scrollIntoView({ block: 'center' }))
  await expect(group.getByRole('checkbox').first()).toBeInViewport({ ratio: 1 })
  await expect(group.getByRole('checkbox').last()).toBeInViewport({ ratio: 1 })
  await expect(register).toBeInViewport({ ratio: 1 })
  await group.getByRole('button', { name: 'Read Application Terms' }).click()
  const dialog = page.getByRole('dialog', { name: 'Application Terms' })
  await expect(dialog).toContainText('Bring your event pass.')
  await dialog.getByRole('button', { name: 'Close' }).click()
  const terms = group.getByRole('checkbox', { name: 'I agree to the Application Terms.' })
  await expect(terms).not.toBeChecked()
  await terms.check()
  await expect(group.locator('[data-registration-field="termsAccepted"]')).toHaveCSS('box-shadow', 'none')
  await expect(terms).toHaveCSS('outline-style', 'none')
  await page.keyboard.press('Shift+Tab')
  const attendance = group.getByRole('checkbox', { name: /attend in person/ })
  await expect(attendance).toBeFocused()
  await expect(attendance).toHaveCSS('outline-width', '2px')
  await register.click()
})

Then('I can confirm attendance without checking the terms again', async ({ page }) => {
  const attendance = page.getByRole('checkbox', { name: /attend in person/ })
  await expect(attendance).toBeFocused()
  await expect(attendance).toHaveAccessibleDescription('Confirm that you can attend in person.')
  await expect(page.getByRole('checkbox', { name: 'I agree to the Application Terms.' })).toBeChecked()
  await attendance.check()
  await expect(page.getByText('2 of 2 complete')).toBeVisible()
})

When('I send my registration', async ({ page }) => {
  const [response] = await Promise.all([
    page.waitForResponse(candidate => candidate.url().endsWith('/applications') && candidate.request().method() === 'POST'),
    page.getByRole('button', { name: 'Register', exact: true }).click()
  ])

  expect(response.ok(), await response.text()).toBe(true)
  expect(response.request().postDataJSON()).toMatchObject({
    applicationTermsDocumentId: 'terms_registration_questions',
    inPersonAttendanceCommitment: true
  })
  await page.setViewportSize({ width: 1280, height: 720 })
})

// This step signs the browser in as the event admin. Later steps can only read the participant list it opens.
Then('the event admin should read my answer {string} to {string} in the participant list of {string}', async ({ page }, answer: string, question: string, eventSlug: string) => {
  await signInAs(eventAdminPersona, page)
  await page.goto(`/account/events/${eventSlug}?tab=participants`)
  // Confirmed participants are behind the Approved filter of the admin list.
  await page.getByRole('button', { name: /^Approved/ }).click()

  // The fixture event has one registration: the one that the scenario sent.
  const answers = page.locator('[data-testid^="admin-application-registration-answers-"]')

  await expect(answers.getByText(question)).toBeVisible()
  await expect(answers.getByText(answer, { exact: true })).toBeVisible()
})

When('I add the registration question {string}', async ({ page }, question: string) => {
  const editor = await registrationQuestionEditor(page)

  await editor.getByRole('button', { name: 'Add question' }).click()
  await editor.getByLabel('Question', { exact: true }).fill(question)
})

Then('the builder should keep the registration question {string} after a reload', async ({ page }, question: string) => {
  await page.reload()
  await waitForNuxtHydration(page)

  const editor = await registrationQuestionEditor(page)

  await expect(editor.getByLabel('Question', { exact: true })).toHaveValue(question)
})

// Reads the participant list that the previous step opened. The review shows each ticked choice on
// its own line; the text check compares with the line breaks as spaces.
Then('the answer to {string} should list {string} and {string}', async ({ page }, question: string, first: string, second: string) => {
  const answers = page.locator('[data-testid^="admin-application-registration-answers-"]')
  const answer = answers.getByText(question).locator('xpath=..').locator('p')

  await expect(answer).toHaveText(`${first}\n${second}`)
})
