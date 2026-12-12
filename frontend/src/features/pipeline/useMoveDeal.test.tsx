import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { keys } from '../../api/queries'
import type { Deal, Pipeline, Stage } from '../../api/types'
import { ToastProvider } from '../../components/Toasts'
import { localToday } from '../../lib/today'
import { makeTestClient, mockFetch } from '../../test/render'
import { moveOnBoard, useMoveDeal } from './useMoveDeal'

const TODAY = '2026-12-05'

function deal(
  id: number,
  stage: Stage,
  value: number,
  probability: number,
  close_date: string | null = '2027-01-31',
): Deal {
  return {
    id,
    name: `Deal ${id}`,
    stage,
    value,
    probability,
    close_date,
    position: id,
    late: false,
    organization: null,
    contact: null,
    created_at: '',
    updated_at: '',
    created_by: { id: 'local-priya', name: 'Priya Shah' },
    updated_by: { id: 'local-priya', name: 'Priya Shah' },
  }
}

function makeBoard(): Pipeline {
  const columns = [
    { stage: 'new' as Stage, deals: [deal(1, 'new', 1000, 10), deal(2, 'new', 2000, 10)] },
    { stage: 'qualified' as Stage, deals: [deal(3, 'qualified', 4000, 25, '2026-12-01')] },
    { stage: 'proposal' as Stage, deals: [] },
    { stage: 'negotiation' as Stage, deals: [deal(4, 'negotiation', 10000, 75)] },
    // Won shows only some of its deals: its totals count more than the cards.
    { stage: 'won' as Stage, deals: [deal(5, 'won', 5000, 100, '2026-11-01')], hidden: { count: 60, value: 300000 } },
    { stage: 'lost' as Stage, deals: [] },
  ].map((c) => {
    const count = c.hidden?.count ?? c.deals.length
    const value = c.hidden?.value ?? c.deals.reduce((s, d) => s + d.value, 0)
    const expected = c.stage === 'won' ? value : c.deals.reduce((s, d) => s + (d.value * d.probability) / 100, 0)
    return { stage: c.stage, label: c.stage, count, value, expected, deals: c.deals, more: c.hidden ? 59 : 0 }
  })
  columns[1].deals[0].late = true
  return { today: TODAY, columns, open: { count: 4, value: 17000, expected: 8800, late: 1 } }
}

const col = (board: Pipeline, stage: Stage) => board.columns.find((c) => c.stage === stage)!

describe('moveOnBoard', () => {
  it('updates the board and column totals at once when a card changes column', () => {
    const after = moveOnBoard(makeBoard(), 2, 'negotiation', 4, TODAY)
    expect(col(after, 'new').deals.map((d) => d.id)).toEqual([1])
    expect(col(after, 'negotiation').deals.map((d) => d.id)).toEqual([4, 2])
    expect(col(after, 'new')).toMatchObject({ count: 1, value: 1000, expected: 100 })
    expect(col(after, 'negotiation')).toMatchObject({ count: 2, value: 12000, expected: 9000 })
    const moved = col(after, 'negotiation').deals[1]
    expect(moved.probability).toBe(75)
    expect(after.open).toEqual({ count: 4, value: 17000, expected: 8800 - 200 + 1500, late: 1 })
  })

  it('takes a deal out of the open figures when it is won, and sets its close date to today', () => {
    const after = moveOnBoard(makeBoard(), 3, 'won', null, TODAY)
    const won = col(after, 'won')
    expect(won.deals[0]).toMatchObject({ id: 3, probability: 100, close_date: TODAY, late: false })
    expect(won).toMatchObject({ count: 61, value: 304000 })
    expect(after.open).toEqual({ count: 3, value: 13000, expected: 7800, late: 0 })
  })

  it('keeps the totals when a card moves within its column', () => {
    const before = makeBoard()
    const after = moveOnBoard(before, 1, 'new', 2, TODAY)
    expect(col(after, 'new').deals.map((d) => d.id)).toEqual([2, 1])
    expect(col(after, 'new').expected).toBe(col(before, 'new').expected)
    expect(after.open).toEqual(before.open)
  })

  it('keeps the close date when a deal moves back out of Won', () => {
    const after = moveOnBoard(makeBoard(), 5, 'proposal', null, TODAY)
    expect(col(after, 'proposal').deals[0]).toMatchObject({ close_date: '2026-11-01', probability: 50, late: true })
    expect(after.open.late).toBe(2)
  })
})

describe('useMoveDeal', () => {
  function setup(answer: (init?: RequestInit, url?: string) => unknown) {
    const calls = mockFetch({ 'POST /api/deals/2/move': answer })
    const client = makeTestClient()
    client.setQueryData(keys.pipeline, makeBoard())
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <ToastProvider>{children}</ToastProvider>
      </QueryClientProvider>
    )
    const { result } = renderHook(() => useMoveDeal(), { wrapper })
    return { calls, client, result }
  }

  afterEach(() => vi.unstubAllGlobals())

  it('updates the board before the save comes back, and sends the local date', async () => {
    let release: (value: Response) => void = () => {}
    const { calls, client, result } = setup(() => new Promise<Response>((resolve) => (release = resolve)))
    act(() => result.current.move(2, 'proposal', null))
    const board = client.getQueryData<Pipeline>(keys.pipeline)!
    expect(col(board, 'proposal').deals.map((d) => d.id)).toEqual([2])
    expect(col(board, 'proposal').value).toBe(2000)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].url).toBe(`/api/deals/2/move?today=${localToday()}`)
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ stage: 'proposal', after_id: null })
    release(new Response(JSON.stringify(deal(2, 'proposal', 2000, 50)), { status: 200 }))
  })

  it('puts the card back and restores the totals when the save fails', async () => {
    const before = makeBoard()
    const { client, result } = setup(
      () =>
        new Response(JSON.stringify({ message: 'Something went wrong while saving. Try again.', fields: {} }), {
          status: 500,
        }),
    )
    act(() => result.current.move(2, 'won', null))
    expect(col(client.getQueryData<Pipeline>(keys.pipeline)!, 'won').count).toBe(61)
    await waitFor(() => expect(col(client.getQueryData<Pipeline>(keys.pipeline)!, 'won').count).toBe(60))
    const restored = client.getQueryData<Pipeline>(keys.pipeline)!
    expect(restored.columns).toEqual(before.columns)
    expect(restored.open).toEqual(before.open)
  })
})
