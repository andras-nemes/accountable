import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Deal, PipelineColumn, Stage } from '../../api/types'
import { formatMoney, formatNumber } from '../../lib/format'
import { isOpen, STAGE_COLORS } from '../../lib/stages'
import { DealCard } from './DealCard'
import { Icon } from '../../components/Icon'
import { QuickAddDeal } from './QuickAddDeal'

export function columnId(stage: Stage) {
  return `column-${stage}`
}

/** One stage: its figures, its cards in order, and "Add deal". */
export function Column({
  column,
  deals,
  openValue,
  today,
  onMove,
}: {
  column: PipelineColumn
  deals: Deal[]
  openValue: number
  today: string
  onMove: (deal: Deal, stage: Stage) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: columnId(column.stage), data: { stage: column.stage } })
  const [adding, setAdding] = useState(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const doneAdding = () => {
    setAdding(false)
    requestAnimationFrame(() => addButton.current?.focus())
  }
  const open = isOpen(column.stage)
  const colors = STAGE_COLORS[column.stage]
  const share = open && openValue > 0 ? column.value / openValue : 0
  const headingId = `col-${column.stage}`
  return (
    <section
      className={`col${open ? '' : ' closed'}${isOver ? ' over' : ''}`}
      aria-labelledby={headingId}
      data-stage={column.stage}
    >
      <header className="ch">
        <h2 className="n" id={headingId}>
          <span className="dot" style={{ background: colors.fill }} aria-hidden="true" />
          {column.label}
          <span className="c" aria-label={`${column.count} deals`}>
            {formatNumber(column.count)}
          </span>
        </h2>
        <p className="v">
          <b data-testid={`column-value-${column.stage}`}>{formatMoney(column.value)}</b>
          {open ? (
            <span>
              exp. <em data-testid={`column-expected-${column.stage}`}>{formatMoney(column.expected)}</em>
            </span>
          ) : (
            <span>closed</span>
          )}
        </p>
        {open && (
          <div className="share" aria-hidden="true">
            <i style={{ width: `${Math.round(share * 100)}%`, background: colors.fill }} />
          </div>
        )}
      </header>
      <div className="col-body">
        {adding && <QuickAddDeal stage={column.stage} onDone={doneAdding} />}
        <SortableContext
          id={columnId(column.stage)}
          items={deals.map((d) => d.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul ref={setNodeRef} className="cards" aria-label={`${column.label} deals`}>
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} today={today} onMove={onMove} />
            ))}
          </ul>
        </SortableContext>
        {column.more > 0 && (
          <p className="more">
            and {formatNumber(column.more)} more in <Link to="/deals">Deals</Link>
          </p>
        )}
        <button
          ref={addButton}
          type="button"
          className="addr"
          onClick={() => setAdding(true)}
          aria-label={`Add deal in ${column.label}`}
          aria-expanded={adding}
        >
          <Icon name="plus" small />
          Add deal
        </button>
      </div>
    </section>
  )
}
