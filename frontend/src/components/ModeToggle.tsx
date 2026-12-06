import { useState } from 'react'
import { applyMode, readMode, saveMode, type Mode } from '../lib/mode'
import { Icon } from './Icon'

/** The rail's light and dark mode switch. Like the section links, an icon with its name under it,
 * named after the mode it switches to. */
export function ModeToggle() {
  const [mode, setMode] = useState<Mode>(readMode)
  const next: Mode = mode === 'dark' ? 'light' : 'dark'
  const switchMode = () => {
    applyMode(next)
    saveMode(next)
    setMode(next)
  }
  return (
    <button type="button" className="mode-toggle" onClick={switchMode}>
      <Icon name={next === 'dark' ? 'moon' : 'sun'} />
      {next === 'dark' ? 'Dark mode' : 'Light mode'}
    </button>
  )
}
