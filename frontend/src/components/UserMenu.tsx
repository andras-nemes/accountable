/**
 * The menu under your initials, at the right end of every page's header: who you are, the theme
 * (light, dark or system) and signing out. Radix makes it work with the keyboard like the other
 * menus.
 */
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useState } from 'react'
import { useAuth } from '../auth/context'
import { initials } from '../auth/names'
import { applyTheme, readTheme, saveTheme, type Theme } from '../lib/theme'
import { Icon, type IconName } from './Icon'

const THEMES: { value: Theme; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'system', label: 'System', icon: 'monitor' },
]

export function UserMenu() {
  const { person, signOut } = useAuth()
  const [theme, setTheme] = useState<Theme>(readTheme)
  if (!person) return null

  const choose = (value: string) => {
    const chosen = value as Theme
    applyTheme(chosen)
    saveTheme(chosen)
    setTheme(chosen)
  }

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        {/* Named by hidden text, not aria-label, so the initials shown don't contradict the name */}
        <button type="button" className="user-button">
          <span className="avatar" aria-hidden="true">
            {initials(person.name)}
          </span>
          <span className="sr-only">Account: {person.name}</span>
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu user-menu" align="end" sideOffset={8}>
          <div className="user-menu-person">
            <strong>{person.name}</strong>
            <span>{person.email}</span>
          </div>
          <DropdownMenu.Separator className="menu-separator" />
          <DropdownMenu.Label className="menu-label">Theme</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={theme} onValueChange={choose}>
            {THEMES.map((option) => (
              <DropdownMenu.RadioItem
                key={option.value}
                value={option.value}
                className="menu-item"
                // Choosing a theme keeps the menu open, so the change can be seen and undone.
                onSelect={(event) => event.preventDefault()}
              >
                <Icon name={option.icon} small />
                {option.label}
                <DropdownMenu.ItemIndicator className="menu-check">
                  <Icon name="check" small />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator className="menu-separator" />
          <DropdownMenu.Item className="menu-item" onSelect={() => void signOut()}>
            <Icon name="signOut" small />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
