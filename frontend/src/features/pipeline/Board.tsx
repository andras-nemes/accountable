import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DroppableContainer,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useCallback, useMemo, useRef, useState } from 'react'
import type { Deal, Pipeline, Stage } from '../../api/types'
import { STAGE_LABELS, STAGES } from '../../lib/stages'
import { localToday } from '../../lib/today'
import { Column, columnId } from './Column'
import { CardBody } from './DealCard'
import { useMoveDeal } from './useMoveDeal'

type Order = Record<Stage, number[]>

function orderOf(board: Pipeline): Order {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.deals.map((d) => d.id)])) as Order
}

function stageOfColumnId(id: UniqueIdentifier): Stage | null {
  const text = String(id)
  return text.startsWith('column-') ? (text.slice('column-'.length) as Stage) : null
}

function containerOf(order: Order, id: UniqueIdentifier): Stage | null {
  return stageOfColumnId(id) ?? STAGES.find((stage) => order[stage].includes(Number(id))) ?? null
}

function containerIdOf(entry: DroppableContainer): UniqueIdentifier {
  return entry.data.current?.sortable?.containerId ?? entry.id
}

/**
 * dnd-kit's sortable keyboard moves, kept to what a person expects on a board: Left and Right
 * go to the next column (the card's own column starts a pixel to its right, and would
 * otherwise count as "to the right"), Up and Down stay among the cards in its own column.
 */
const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const horizontal = event.code === 'ArrowLeft' || event.code === 'ArrowRight'
  const vertical = event.code === 'ArrowUp' || event.code === 'ArrowDown'
  if (!horizontal && !vertical) return sortableKeyboardCoordinates(event, args)
  const { context } = args
  const activeEntry = context.active ? context.droppableContainers.get(context.active.id) : undefined
  const own = activeEntry ? containerIdOf(activeEntry) : undefined
  const all = context.droppableContainers
  const keep = (entry: DroppableContainer) =>
    horizontal
      ? containerIdOf(entry) !== own
      : containerIdOf(entry) === own && entry.data.current?.sortable !== undefined
  const filtered = {
    getEnabled: () => all.getEnabled().filter(keep),
    get: (id: UniqueIdentifier) => all.get(id),
  } as unknown as typeof all
  return sortableKeyboardCoordinates(event, { ...args, context: { ...context, droppableContainers: filtered } })
}

/**
 * The board: one column per stage. Cards can be dragged between columns and within one, and
 * stay exactly where they're dropped. The same moves work from the keyboard.
 */
/** Does a deal match the "Find a deal" text? Name, organization or main contact, case ignored. */
export function matchesFind(deal: Deal, find: string): boolean {
  const text = find.trim().toLowerCase()
  if (!text) return true
  return [deal.name, deal.organization?.name, deal.contact?.name].some((v) => v?.toLowerCase().includes(text))
}

export function Board({ board, find = '' }: { board: Pipeline; find?: string }) {
  const today = localToday()
  const { move } = useMoveDeal()
  const [order, setOrder] = useState<Order | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const startStage = useRef<Stage | null>(null)

  const deals = useMemo(() => new Map(board.columns.flatMap((c) => c.deals.map((d) => [d.id, d] as const))), [board])
  const current = order ?? orderOf(board)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardKeyboardCoordinates,
      // Space picks up and drops. Enter is kept for opening the deal.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const nameOf = (id: UniqueIdentifier) => deals.get(Number(id))?.name ?? 'The deal'
  const placeOf = (id: UniqueIdentifier | undefined) => {
    if (id === undefined) return 'outside the board'
    const stage = containerOf(current, id)
    if (!stage) return 'outside the board'
    const index = current[stage].indexOf(Number(id))
    return `${STAGE_LABELS[stage]}, position ${index < 0 ? 1 : index + 1} of ${Math.max(current[stage].length, 1)}`
  }
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${nameOf(active.id)}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
    onDragOver: ({ active, over }) => `${nameOf(active.id)} is over ${placeOf(over?.id)}.`,
    onDragEnd: ({ active, over }) => `${nameOf(active.id)} dropped in ${placeOf(over?.id)}.`,
    onDragCancel: ({ active }) => `Move cancelled. ${nameOf(active.id)} is back where it was.`,
  }

  const onDragStart = ({ active }: DragStartEvent) => {
    const start = orderOf(board)
    setOrder(start)
    setActiveId(Number(active.id))
    startStage.current = containerOf(start, active.id)
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !order) return
    const from = containerOf(order, active.id)
    const to = containerOf(order, over.id)
    if (!from || !to || from === to) return
    setOrder((prev) => {
      if (!prev) return prev
      const fromItems = prev[from].filter((id) => id !== Number(active.id))
      const toItems = [...prev[to]]
      const overIndex = toItems.indexOf(Number(over.id))
      const index = overIndex >= 0 ? overIndex : toItems.length
      toItems.splice(index, 0, Number(active.id))
      return { ...prev, [from]: fromItems, [to]: toItems }
    })
  }

  const finish = () => {
    setOrder(null)
    setActiveId(null)
    startStage.current = null
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || !order) return finish()
    const id = Number(active.id)
    const stage = containerOf(order, active.id)
    if (!stage) return finish()
    let items = order[stage]
    const overIndex = items.indexOf(Number(over.id))
    const activeIndex = items.indexOf(id)
    if (overIndex >= 0 && overIndex !== activeIndex) items = arrayMove(items, activeIndex, overIndex)
    const index = items.indexOf(id)
    const afterId = index > 0 ? items[index - 1] : null
    const before = orderOf(board)[startStage.current ?? stage]
    const unchanged = stage === startStage.current && before.indexOf(id) === index
    if (!unchanged) move(id, stage, afterId)
    finish()
  }

  const openValue = board.open.value
  const moveFromMenu = useCallback((deal: Deal, stage: Stage) => move(deal.id, stage, null), [move])
  const active = activeId !== null ? deals.get(activeId) : undefined

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={finish}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'To move this deal, press Space to pick it up, use the arrow keys to move it, and press Space to drop it. Press Escape to cancel. Press Enter to open the deal, or the menu key for Move to stage.',
        },
      }}
    >
      <div className="board">
        {board.columns.map((column) => (
          <Column
            key={column.stage}
            column={column}
            deals={current[column.stage]
              .map((id) => deals.get(id)!)
              .filter((deal) => deal && (deal.id === activeId || matchesFind(deal, find)))}
            openValue={openValue}
            today={today}
            onMove={moveFromMenu}
          />
        ))}
      </div>
      <DragOverlay>
        {active ? (
          <div className={`card overlay${active.late ? ' late' : ''}`}>
            <CardBody deal={active} today={today} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

export { columnId }
