import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MODE_STORAGE_KEY } from '../lib/mode'
import { ModeToggle } from './ModeToggle'

const root = document.documentElement

afterEach(() => {
  localStorage.clear()
  root.removeAttribute('data-mode')
})

function iconOf(button: HTMLElement) {
  return button.querySelector('svg')?.getAttribute('data-icon')
}

describe('ModeToggle', () => {
  it('offers dark mode, with the moon, in light mode', () => {
    render(<ModeToggle />)
    const button = screen.getByRole('button', { name: 'Dark mode' })
    expect(iconOf(button)).toBe('moon')
  })

  it('switches to dark mode and remembers it, then offers light mode with the sun', async () => {
    render(<ModeToggle />)
    await userEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
    expect(root).toHaveAttribute('data-mode', 'dark')
    expect(localStorage.getItem(MODE_STORAGE_KEY)).toBe('dark')
    const button = screen.getByRole('button', { name: 'Light mode' })
    expect(iconOf(button)).toBe('sun')
  })

  it('switches back to light mode and remembers that too', async () => {
    render(<ModeToggle />)
    await userEvent.click(screen.getByRole('button', { name: 'Dark mode' }))
    await userEvent.click(screen.getByRole('button', { name: 'Light mode' }))
    expect(root).not.toHaveAttribute('data-mode')
    expect(localStorage.getItem(MODE_STORAGE_KEY)).toBe('light')
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
  })

  it.each(['{Enter}', ' '])('works from the keyboard with %j', async (key) => {
    render(<ModeToggle />)
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Dark mode' })).toHaveFocus()
    await userEvent.keyboard(key)
    expect(root).toHaveAttribute('data-mode', 'dark')
    expect(screen.getByRole('button', { name: 'Light mode' })).toHaveFocus()
  })

  it('starts by offering light mode when dark mode was stored', () => {
    localStorage.setItem(MODE_STORAGE_KEY, 'dark')
    render(<ModeToggle />)
    expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument()
  })
})
