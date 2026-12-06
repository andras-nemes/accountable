import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { errorMessage } from '../../api/client'
import { keys, moveDealRequest } from '../../api/queries'
import type { Deal, Pipeline, PipelineColumn, Stage } from '../../api/types'
import { useToast } from '../../components/Toasts'
import { isLate, isOpen, STAGE_LABELS, USUAL_PROBABILITY } from '../../lib/stages'
import { localToday } from '../../lib/today'

/**
 * The board after a card moves: the card goes just below `afterId` (the top when null), takes
 * the new stage's rules, and the columns' and the board's figures change with it.
 * Column totals change by the card's own figures, because Won and Lost don't show every deal.
 */
export function moveOnBoard(
  board: Pipeline,
  dealId: number,
  toStage: Stage,
  afterId: number | null,
  today: string,
): Pipeline {
  const from = board.columns.find((c) => c.deals.some((d) => d.id === dealId))
  if (!from) return board
  const old = from.deals.find((d) => d.id === dealId)!
  const changed = from.stage !== toStage
  const closed = toStage === 'won' || toStage === 'lost'
  const moved: Deal = changed
    ? {
        ...old,
        stage: toStage,
        probability: USUAL_PROBABILITY[toStage],
        close_date: closed ? today : old.close_date,
      }
    : { ...old }
  moved.late = isLate(moved.stage, moved.close_date, today)

  const columns: PipelineColumn[] = board.columns.map((column) => {
    let deals = column.deals.filter((d) => d.id !== dealId)
    let { count, value, expected } = column
    if (column.stage === from.stage && changed) {
      count -= 1
      value -= old.value
      expected -= (old.value * old.probability) / 100
    }
    if (column.stage === toStage) {
      const index = afterId === null ? 0 : deals.findIndex((d) => d.id === afterId) + 1
      deals = [...deals.slice(0, index), moved, ...deals.slice(index)]
      if (changed) {
        count += 1
        value += moved.value
        expected += (moved.value * moved.probability) / 100
      }
    }
    return { ...column, deals, count, value, expected }
  })

  const open = columns.filter((c) => isOpen(c.stage))
  return {
    ...board,
    columns,
    open: {
      count: open.reduce((sum, c) => sum + c.count, 0),
      value: open.reduce((sum, c) => sum + c.value, 0),
      expected: open.reduce((sum, c) => sum + c.expected, 0),
      late: open.reduce((sum, c) => sum + c.deals.filter((d) => d.late).length, 0),
    },
  }
}

interface MoveVars {
  dealId: number
  stage: Stage
  afterId: number | null
  today: string
  previous: Pipeline | undefined
}

/**
 * Moves a deal on the pipeline. The board and its totals change at once; the save follows
 * with the browser's local date. If the save fails, the card goes back and a message says why.
 */
export function useMoveDeal() {
  const client = useQueryClient()
  const toast = useToast()
  const mutation = useMutation({
    mutationFn: ({ dealId, stage, afterId, today }: MoveVars) => moveDealRequest(dealId, stage, afterId, today),
    onError: (error, vars) => {
      if (vars.previous) client.setQueryData(keys.pipeline, vars.previous)
      toast(`Couldn't move the deal. ${errorMessage(error)}`, 'error')
    },
    onSettled: () => client.invalidateQueries({ queryKey: keys.all }),
  })
  const { mutate } = mutation

  const move = useCallback(
    (dealId: number, stage: Stage, afterId: number | null) => {
      const today = localToday()
      const previous = client.getQueryData<Pipeline>(keys.pipeline)
      void client.cancelQueries({ queryKey: keys.pipeline })
      if (previous) client.setQueryData(keys.pipeline, moveOnBoard(previous, dealId, stage, afterId, today))
      mutate({ dealId, stage, afterId, today, previous })
    },
    [client, mutate],
  )
  return { move, isPending: mutation.isPending }
}

export function movedMessage(name: string, stage: Stage) {
  return `${name} moved to ${STAGE_LABELS[stage]}`
}
