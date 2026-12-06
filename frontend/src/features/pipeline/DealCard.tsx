import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { memo, useState } from 'react'
import { Icon } from '../../components/Icon'
import { useNavigate } from 'react-router'
import type { Deal, Stage } from '../../api/types'
import { daysBetween, formatDate, formatMoney, formatProbability } from '../../lib/format'
import { MoveToStageMenu } from './MoveToStageMenu'

export function lateBy(deal: Deal, today: string): string {
  const days = daysBetween(deal.close_date!, today)
  return `Late by ${days} ${days === 1 ? 'day' : 'days'}`
}

function DateLine({ deal, today }: { deal: Deal; today: string }) {
  if (deal.late)
    return (
      <p className="dt late">
        <span>{lateBy(deal, today)}</span>
        <span>{formatDate(deal.close_date, undefined, false)}</span>
      </p>
    )
  if (!deal.close_date) return <p className="dt">No close date</p>
  const word = deal.stage === 'won' ? 'Won' : deal.stage === 'lost' ? 'Lost' : 'Closes'
  const sameYear = deal.close_date.slice(0, 4) === today.slice(0, 4)
  return <p className="dt">{`${word} ${formatDate(deal.close_date, undefined, !sameYear)}`}</p>
}

export function CardBody({ deal, today }: { deal: Deal; today: string }) {
  const who = [deal.organization?.name, deal.contact?.name].filter(Boolean).join(' · ')
  return (
    <>
      <p className="r1">
        <span className="val">{formatMoney(deal.value)}</span>
        <span className="pr">{formatProbability(deal.probability)}</span>
      </p>
      <h3 className="card-name">{deal.name}</h3>
      {who && <p className="o">{who}</p>}
      <DateLine deal={deal} today={today} />
    </>
  )
}

/**
 * A deal on the board. Drag it, or focus it and press Space to pick it up, the arrow keys to
 * move and Space to drop. Enter opens the deal; the menu key opens "Move to stage".
 */
export const DealCard = memo(function DealCard({
  deal,
  today,
  onMove,
}: {
  deal: Deal
  today: string
  onMove: (deal: Deal, stage: Stage) => void
}) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  // The menu is made the first time it's opened: hundreds of closed menus slow the board down.
  const [menuUsed, setMenuUsed] = useState(false)
  const openMenu = () => {
    setMenuUsed(true)
    setMenuOpen(true)
  }
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  })
  const closed = deal.stage === 'won' || deal.stage === 'lost'
  return (
    <li
      ref={setNodeRef}
      className={`card${deal.late ? ' late' : ''}${closed ? ' closed' : ''}${isDragging ? ' dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={deal.id}
    >
      <div
        ref={setActivatorNodeRef}
        className="card-handle"
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/deals/${deal.id}`)}
        onKeyDown={(event) => {
          listeners?.onKeyDown?.(event)
          if (event.defaultPrevented) return
          if (event.key === 'Enter') navigate(`/deals/${deal.id}`)
          if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
            event.preventDefault()
            openMenu()
          }
        }}
      >
        <CardBody deal={deal} today={today} />
      </div>
      {menuUsed ? (
        <MoveToStageMenu
          compact
          dealName={deal.name}
          stage={deal.stage}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          onMove={(stage) => onMove(deal, stage)}
        />
      ) : (
        <button
          type="button"
          className="icon-btn card-menu"
          aria-label={`Move to stage: ${deal.name}`}
          aria-haspopup="menu"
          aria-expanded={false}
          onClick={openMenu}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
              event.preventDefault()
              openMenu()
            }
          }}
        >
          <Icon name="more" small />
        </button>
      )}
    </li>
  )
})
