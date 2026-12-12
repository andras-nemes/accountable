import { useState } from 'react'
import { usePipeline, useSaveRecord } from '../api/queries'
import { PageHeader } from '../components/AppShell'
import { DealForm } from '../components/DealForm'
import { Icon } from '../components/Icon'
import { RecordDialog } from '../components/RecordDialog'
import { ErrorState, Skeleton } from '../components/States'
import { Board } from '../features/pipeline/Board'
import { formatMoney, formatNumber } from '../lib/format'
import { OPEN_STAGES, STAGE_COLORS, STAGE_LABELS } from '../lib/stages'

export function PipelinePage() {
  const query = usePipeline()
  const save = useSaveRecord('deals')
  const [adding, setAdding] = useState(false)
  const board = query.data

  return (
    <>
      <PageHeader
        title="Pipeline"
        sub={board ? `${formatNumber(board.open.count)} open ${board.open.count === 1 ? 'deal' : 'deals'}` : undefined}
        actions={
          <button type="button" className="btn header-primary" onClick={() => setAdding(true)}>
            <Icon name="plus" small />
            Add deal
          </button>
        }
      />
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : !board ? (
        <div role="status" aria-label="Loading the pipeline">
          <Skeleton height={52} style={{ borderRadius: 14, marginBottom: 16 }} />
          <div className="board">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={420} style={{ borderRadius: 14 }} />
            ))}
          </div>
        </div>
      ) : (
        <>
          <section className="sumbar" aria-label="Open pipeline">
            <p>
              Open value <b data-testid="open-value">{formatMoney(board.open.value)}</b>
            </p>
            <p className="g">
              Expected revenue <b data-testid="open-expected">{formatMoney(board.open.expected)}</b>
            </p>
            <div
              className="seg"
              role="img"
              aria-label={`Share of open value: ${OPEN_STAGES.map((s) => {
                const c = board.columns.find((col) => col.stage === s)!
                return `${STAGE_LABELS[s]} ${board.open.value ? Math.round((c.value / board.open.value) * 100) : 0}%`
              }).join(', ')}`}
            >
              {OPEN_STAGES.map((s) => {
                const c = board.columns.find((col) => col.stage === s)!
                return <i key={s} style={{ flex: c.value || 0.0001, background: STAGE_COLORS[s].onHero }} />
              })}
            </div>
          </section>
          <Board board={board} />
        </>
      )}
      <RecordDialog open={adding} onOpenChange={setAdding} title="Add deal">
        <DealForm
          onCancel={() => setAdding(false)}
          onSave={async (payload) => {
            await save.mutateAsync({ data: { ...payload } })
            setAdding(false)
          }}
        />
      </RecordDialog>
    </>
  )
}
