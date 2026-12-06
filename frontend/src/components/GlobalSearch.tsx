import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api/client'
import { localToday } from '../lib/today'
import type { Contact, Deal, OrganizationRow, Page } from '../api/types'
import { SEARCH_DELAY_MS } from './DataTable'
import { Icon } from './Icon'

interface Results {
  organizations: OrganizationRow[]
  contacts: Contact[]
  deals: Deal[]
}

async function searchAll(q: string, signal: AbortSignal): Promise<Results> {
  const query = { q, page_size: 5 }
  const [organizations, contacts, deals] = await Promise.all([
    api<Page<OrganizationRow>>('/organizations', { query, signal }),
    api<Page<Contact>>('/contacts', { query, signal }),
    api<Page<Deal>>('/deals', { query: { ...query, today: localToday() }, signal }),
  ])
  return { organizations: organizations.items, contacts: contacts.items, deals: deals.items }
}

/**
 * The header's search across organizations, contacts and deals. Results show under the box
 * as links; the arrow keys or Tab move into them, Escape closes.
 */
export function GlobalSearch() {
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const panelId = useId()

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text])

  const results = useQuery({
    queryKey: ['accountable', 'search', q],
    queryFn: ({ signal }) => searchAll(q, signal),
    enabled: q.length > 0,
    staleTime: 5_000,
  })

  // Close when the focus or a click leaves the search.
  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const links = () => Array.from(box.current?.querySelectorAll<HTMLAnchorElement>('.search-results a') ?? [])
  const close = () => {
    setOpen(false)
    input.current?.focus()
  }
  // On the box and each result: Escape closes, the arrow keys move between them
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const all = links()
    if (!all.length) return
    event.preventDefault()
    const index = all.indexOf(document.activeElement as HTMLAnchorElement)
    const next = event.key === 'ArrowDown' ? index + 1 : index - 1
    if (next < 0) input.current?.focus()
    else all[Math.min(next, all.length - 1)].focus()
  }

  const data = results.data
  const count = data ? data.organizations.length + data.contacts.length + data.deals.length : 0
  const showPanel = open && q.length > 0

  const group = (title: string, items: { id: number; name: string; to: string; sub?: string | null }[]) =>
    items.length > 0 && (
      <div className="search-group">
        <p className="search-group-title">{title}</p>
        <ul>
          {items.map((item) => (
            <li key={item.to}>
              <Link to={item.to} onClick={() => setOpen(false)} onKeyDown={onKeyDown}>
                <span>{item.name}</span>
                {item.sub && <span className="search-sub">{item.sub}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    )

  return (
    <div className="global-search" ref={box}>
      <div className="search-box header-search">
        <Icon name="search" small />
        <input
          ref={input}
          type="search"
          aria-label="Search organizations, contacts and deals"
          placeholder="Search organizations, contacts and deals"
          value={text}
          aria-controls={showPanel ? panelId : undefined}
          onChange={(event) => {
            setText(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </div>
      {showPanel && (
        <div className="search-results" id={panelId} role="region" aria-label="Search results">
          {results.isPending || q !== text.trim() ? (
            <p className="search-note">Searching…</p>
          ) : results.isError ? (
            <p className="search-note">Search isn't working right now. Try again.</p>
          ) : count === 0 ? (
            <p className="search-note">Nothing matches “{q}”.</p>
          ) : (
            <>
              {group(
                'Organizations',
                data!.organizations.map((o) => ({
                  id: o.id,
                  name: o.name,
                  to: `/organizations/${o.id}`,
                  sub: o.industry,
                })),
              )}
              {group(
                'Contacts',
                data!.contacts.map((c) => ({
                  id: c.id,
                  name: c.name,
                  to: `/contacts/${c.id}`,
                  sub: c.organization?.name,
                })),
              )}
              {group(
                'Deals',
                data!.deals.map((d) => ({ id: d.id, name: d.name, to: `/deals/${d.id}`, sub: d.organization?.name })),
              )}
            </>
          )}
          <p className="sr-only" aria-live="polite">
            {data && q === text.trim() ? `${count} ${count === 1 ? 'result' : 'results'}` : ''}
          </p>
        </div>
      )}
    </div>
  )
}
