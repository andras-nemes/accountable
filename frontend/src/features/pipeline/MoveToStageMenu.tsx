import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useCallback } from 'react'
import type { Stage } from '../../api/types'
import { Icon } from '../../components/Icon'
import { STAGE_COLORS, STAGE_LABELS, STAGES, USUAL_PROBABILITY } from '../../lib/stages'

/**
 * The keyboard way to move a deal: a menu of the stages with their usual probability.
 * Enter opens it, the arrow keys move, Enter picks and Escape closes. The current stage is marked.
 */
export function MoveToStageMenu({
  dealName,
  stage,
  onMove,
  open,
  onOpenChange,
  compact = false,
}: {
  dealName: string
  stage: Stage
  onMove: (stage: Stage) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  compact?: boolean
}) {
  // Start on the first stage, however the menu was opened (a click, Enter or the menu key).
  const startOnFirstStage = useCallback((content: HTMLDivElement | null) => {
    if (content) requestAnimationFrame(() => content.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus())
  }, [])
  return (
    <DropdownMenu.Root open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenu.Trigger asChild>
        {compact ? (
          <button type="button" className="icon-btn card-menu" aria-label={`Move to stage: ${dealName}`}>
            <Icon name="more" small />
          </button>
        ) : (
          <button type="button" className="btn on-page">
            <Icon name="move" small />
            Move to stage
          </button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu" align="end" sideOffset={6} ref={startOnFirstStage}>
          <DropdownMenu.Label className="menu-label">Move to stage</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={stage} onValueChange={(value) => value !== stage && onMove(value as Stage)}>
            {STAGES.map((s) => (
              <DropdownMenu.RadioItem key={s} value={s} className="menu-item">
                <span className="dot" style={{ background: STAGE_COLORS[s].fill }} aria-hidden="true" />
                <span style={{ flex: 1 }}>{STAGE_LABELS[s]}</span>
                <span className="menu-meta">{s === stage ? 'Current' : `${USUAL_PROBABILITY[s]}%`}</span>
                <DropdownMenu.ItemIndicator className="menu-check">
                  <Icon name="check" small />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
