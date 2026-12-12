import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { formatLongDate } from '../lib/format'
import { GlobalSearch } from './GlobalSearch'
import { localToday } from '../lib/today'
import { Icon, type IconName } from './Icon'
import { UserMenu } from './UserMenu'

const SECTIONS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/organizations', label: 'Organizations', icon: 'organization' },
  { to: '/contacts', label: 'Contacts', icon: 'contact' },
  { to: '/deals', label: 'Deals', icon: 'deal' },
  { to: '/pipeline', label: 'Pipeline', icon: 'pipeline' },
]

/** Mockup 3's icon rail, with each section's full name, and the page area. */
export function AppShell() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="shell">
        <aside className="rail-cell">
          <div className="rail">
            <div className="mark" aria-hidden="true">
              A
            </div>
            <nav aria-label="Main">
              {SECTIONS.map((section) => (
                <NavLink key={section.to} to={section.to} end={section.end}>
                  <Icon name={section.icon} />
                  {section.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>
        <main id="main" className="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </>
  )
}

/**
 * The page title, with the short date or a count beside it, then the search across
 * organizations, contacts and deals, the page's buttons, and last the menu under your initials:
 * the search and the menu are in the same place on every page.
 */
export function PageHeader({
  title,
  sub,
  actions,
  before,
}: {
  title: ReactNode
  sub?: ReactNode
  actions?: ReactNode
  before?: ReactNode
}) {
  return (
    <header className="page-header">
      <div>
        {before}
        <h1>
          {title}
          {sub !== undefined && <span className="sub">{sub}</span>}
        </h1>
      </div>
      <div className="actions">
        <GlobalSearch />
        {actions}
        <UserMenu />
      </div>
    </header>
  )
}

export function TodayLabel() {
  return <>{formatLongDate(localToday())}</>
}
