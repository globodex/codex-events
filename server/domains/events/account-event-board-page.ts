import { accountEventBoardPageSchema, boardPageSize } from '#shared/domains/events/board'
import { assertGuard } from '#server/domains/lifecycle-guard'
import { defineAccountEventPageRoute } from './account-event-page-contract'
import { canReadBoard, loadBoard } from './board'

export const accountEventBoardPageRoute = defineAccountEventPageRoute({
  page: 'board',
  schema: accountEventBoardPageSchema,
  authorize: (context) => {
    assertGuard(canReadBoard(context), {
      statusCode: 403,
      code: 'board_access_required',
      message: 'Only confirmed participants and the event team can view this board.'
    })
  },
  load: (context, query) => loadBoard(context, query.boardRows ?? boardPageSize)
})
