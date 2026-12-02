import { aiKnowledgeLevelLabels, aiKnowledgeLevelValues } from '#shared/domains/applications/ai-knowledge'
import { parseRegistrationAnswersJson } from '#shared/domains/applications/registration-answers'
import { customQuestionHasChoices, parseCustomQuestionsJson } from '#shared/domains/events/custom-questions'
import { listEventTracks } from '#server/domains/events'
import { listPublishedEventChallenges } from './challenges'
import { getParticipantApplicationCounts, listApprovedParticipantReportingFields } from './account-event-participants-page'
import type { AccountEventPageContext } from './account-event-page-context'

type CsvRow = [metric: string, answer: string, total: number, checkedIn: number | '']

function csvCell(value: string | number) {
  if (typeof value === 'number') return String(value)
  // Prompts and choices are organizer-authored. Keep them literal in spreadsheet apps.
  const text = /^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value) ? `'${value}` : value
  return `"${text.replaceAll('"', '""')}"`
}

function tallyRows<T extends { checkedIn: boolean }>(
  registrations: T[],
  metric: string,
  labels: string[],
  answersOf: (registration: T) => string[]
): CsvRow[] {
  const counts = new Map(labels.map(label => [label, { total: 0, checkedIn: 0 }]))
  const unanswered = { total: 0, checkedIn: 0 }
  const checkedInTotal = registrations.filter(registration => registration.checkedIn).length
  for (const registration of registrations) {
    const matches = [...new Set(answersOf(registration))]
      .flatMap(answer => counts.get(answer) ?? [])
    for (const bucket of matches.length ? matches : [unanswered]) {
      bucket.total++
      if (registration.checkedIn) bucket.checkedIn++
    }
  }
  return [
    [metric, 'Respondents', registrations.length - unanswered.total, checkedInTotal - unanswered.checkedIn],
    ...Array.from(counts, ([answer, count]): CsvRow => [metric, answer, count.total, count.checkedIn]),
    [metric, 'Not answered / no current choice', unanswered.total, unanswered.checkedIn]
  ]
}

export async function buildParticipantTotalsCsv({ database, event }: AccountEventPageContext) {
  const questions = parseCustomQuestionsJson(event.registrationQuestionsJson)
  const challenges = listPublishedEventChallenges(event)
  const [summary, registrations, tracks] = await Promise.all([
    getParticipantApplicationCounts(database, event.id),
    listApprovedParticipantReportingFields(database, event.id),
    listEventTracks(database, event.id)
  ])
  const { statusCounts, checkedInCount } = summary
  const rows: CsvRow[] = [
    ['Registration status', 'All registrations', Object.values(statusCounts).reduce((a, b) => a + b, 0), checkedInCount],
    ['Registration status', 'Approved', statusCounts.approved, checkedInCount],
    ['Registration status', 'Pending', statusCounts.submitted, ''],
    ['Registration status', 'Rejected', statusCounts.rejected, ''],
    ['Registration status', 'Withdrawn', statusCounts.withdrawn, '']
  ]
  if (event.applicationAiKnowledgeVisible) {
    rows.push(...tallyRows(registrations, 'AI knowledge', Object.values(aiKnowledgeLevelLabels), ({ aiKnowledge }) => {
      const level = aiKnowledgeLevelValues.find(value => value === aiKnowledge)
      return level ? [aiKnowledgeLevelLabels[level]] : []
    }))
  }
  for (const [metric, entries, key] of [
    ['Track choice', tracks.map(track => ({ id: track.id, label: track.name })), 'trackId'],
    ['Open track or challenge choice', challenges.map(challenge => ({ id: challenge.id, label: challenge.title })), 'challengeId']
  ] as const) {
    if (!entries.length) continue
    const labelsById = new Map(entries.map(({ id, label }) => [id, label]))
    rows.push(...tallyRows(registrations, metric, [...new Set(labelsById.values())], (registration) => {
      const label = labelsById.get(registration[key] ?? '')
      return label === undefined ? [] : [label]
    }))
  }

  const withAnswers = registrations.map(({ checkedIn, answersJson }) => {
    const records = parseRegistrationAnswersJson(answersJson)
    return { checkedIn, answers: new Map(records.map(({ questionId, value }) => [questionId, value])) }
  })
  for (const question of questions) {
    const hasChoices = customQuestionHasChoices(question.type)
    const label = hasChoices ? '' : question.type === 'acknowledgement' ? 'Acknowledged' : 'Answered'
    rows.push(...tallyRows(withAnswers, question.prompt, hasChoices ? question.options : [label], ({ answers }) => {
      const value = answers.get(question.id)
      if (hasChoices) return Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
      return value === true || (typeof value === 'string' && value !== '') ? [label] : []
    }))
  }

  return ['Metric,Answer,Codex Events count,Codex Events checked in', ...rows.map(row => row.map(csvCell).join(',')), ''].join('\r\n')
}
