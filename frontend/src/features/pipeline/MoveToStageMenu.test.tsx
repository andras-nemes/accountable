import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MoveToStageMenu } from './MoveToStageMenu'

describe('MoveToStageMenu', () => {
  it('opens with Enter, moves with the arrow keys and picks with Enter', async () => {
    const onMove = vi.fn()
    const user = userEvent.setup()
    render(<MoveToStageMenu dealName="Brand refresh" stage="proposal" onMove={onMove} />)
    screen.getByRole('button', { name: 'Move to stage' }).focus()
    await user.keyboard('{Enter}')
    const menu = await screen.findByRole('menu', { name: 'Move to stage' })
    expect(menu).toBeInTheDocument()
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(6)
    // New is focused first; three steps down is Negotiation.
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
    await user.keyboard('{Enter}')
    expect(onMove).toHaveBeenCalledWith('negotiation')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('marks the current stage and lists the usual probabilities', async () => {
    const user = userEvent.setup()
    render(<MoveToStageMenu dealName="Brand refresh" stage="proposal" onMove={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Move to stage' }))
    const current = screen.getByRole('menuitemradio', { name: /Proposal/ })
    expect(current).toHaveAttribute('aria-checked', 'true')
    expect(current).toHaveTextContent('Current')
    expect(screen.getByRole('menuitemradio', { name: /Negotiation/ })).toHaveTextContent('75%')
    expect(screen.getByRole('menuitemradio', { name: /Won/ })).toHaveAttribute('aria-checked', 'false')
  })

  it('picks a stage with the arrow keys from the top', async () => {
    const onMove = vi.fn()
    const user = userEvent.setup()
    render(<MoveToStageMenu dealName="Brand refresh" stage="new" onMove={onMove} />)
    screen.getByRole('button', { name: 'Move to stage' }).focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('menu')
    // The first item is focused when the menu opens from the keyboard.
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(onMove).toHaveBeenCalledWith('proposal')
  })

  it('closes with Escape without moving', async () => {
    const onMove = vi.fn()
    const user = userEvent.setup()
    render(<MoveToStageMenu dealName="Brand refresh" stage="proposal" onMove={onMove} />)
    const trigger = screen.getByRole('button', { name: 'Move to stage' })
    trigger.focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('menu')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(onMove).not.toHaveBeenCalled()
    expect(trigger).toHaveFocus()
  })
})
