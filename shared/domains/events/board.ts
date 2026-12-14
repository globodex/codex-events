import { z } from 'zod'

export const boardPageSize = 20
export const boardTextLimit = 2000
const text = z.string().trim().min(1).max(boardTextLimit)

export const boardPostSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('announcement'), body: text }),
  z.strictObject({ kind: z.literal('question'), body: text }),
  z.strictObject({ kind: z.literal('qa'), body: text, answer: text }),
  z.strictObject({ kind: z.literal('answer'), questionId: z.string().min(1), body: text })
])

const message = z.object({ id: z.string(), body: z.string(), createdAt: z.string() })
export const accountEventBoardPageSchema = z.object({
  isOpen: z.boolean(),
  canPostAnnouncements: z.boolean(),
  canAsk: z.boolean(),
  announcements: z.array(message),
  hasMoreAnnouncements: z.boolean(),
  questionCount: z.number().int().nonnegative(),
  unansweredCount: z.number().int().nonnegative(),
  questions: z.array(message.extend({
    mine: z.boolean(),
    isTeamQuestion: z.boolean(),
    answer: z.string().nullable(),
    answeredAt: z.string().nullable()
  }))
})

export type BoardPost = z.infer<typeof boardPostSchema>
export type AccountEventBoardPage = z.infer<typeof accountEventBoardPageSchema>

export interface BoardNotificationState {
  eventId: string
  name: string
  slug: string
  announcement: string | null
  answer: string | null
}
