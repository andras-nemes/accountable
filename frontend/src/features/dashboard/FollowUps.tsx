import { useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import type { FollowUp } from '../../api/types'
import { FollowUpCheckbox } from '../../components/FollowUpCheckbox'
import { EmptyState } from '../../components/States'
import { formatDate, formatNumber } from '../../lib/format'

const TABS = [
  { id: 'overdue', label: 'Overdue', empty: 'Nothing overdue.' },
  { id: 'today', label: 'Today', empty: 'Nothing due today.' },
  { id: 'upcoming', label: 'Next 7 days', empty: 'Nothing due in the next 7 days.' },
] as const

type Tab = (typeof TABS)[number]['id']

/** Follow-ups to do: overdue ones first, then today's and the next 7 days'. Each can be marked done here. */
export function FollowUps({
  items,
  headline,
}: {
  items: FollowUp[]
  headline: { follow_ups: number; overdue: number; due_today: number }
}) {
  const count = (tab: Tab) => items.filter((i) => i.due === tab).length
  const [tab, setTab] = useState<Tab>(() => (count('overdue') ? 'overdue' : count('today') ? 'today' : 'upcoming'))
  const shown = items.filter((i) => i.due === tab)

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.findIndex((t) => t.id === tab)
    const next = event.key === 'ArrowRight' ? index + 1 : event.key === 'ArrowLeft' ? index - 1 : null
    if (next === null) return
    event.preventDefault()
    const target = TABS[(next + TABS.length) % TABS.length]
    setTab(target.id)
    document.getElementById(`follow-up-tab-${target.id}`)?.focus()
  }

  return (
    <section className="panel s4 lower" aria-labelledby="follow-ups-heading">
      <h2 id="follow-ups-heading">
        Follow-ups{' '}
        <small data-testid="follow-ups-todo">
          {formatNumber(headline.follow_ups)} to do · {formatNumber(headline.overdue)} overdue ·{' '}
          {formatNumber(headline.due_today)} today
        </small>
      </h2>
      <div className="tabs" role="tablist" aria-label="Follow-ups">
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`follow-up-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="follow-up-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className={t.id === 'overdue' && tab === t.id ? 'on alert' : tab === t.id ? 'on' : undefined}
            onClick={() => setTab(t.id)}
            onKeyDown={onKeyDown}
          >
            {t.label} <span className="num">{count(t.id)}</span>
          </button>
        ))}
      </div>
      <div id="follow-up-panel" role="tabpanel" aria-labelledby={`follow-up-tab-${tab}`} className="follow-up-list">
        {shown.length === 0 ? (
          <EmptyState>
            {TABS.find((t) => t.id === tab)!.empty} Add a follow-up date when you log an activity.
          </EmptyState>
        ) : (
          <ul>
            {shown.map((item) => {
              const to = item.deal ? `/deals/${item.deal.id}` : item.contact ? `/contacts/${item.contact.id}` : null
              const on = [item.deal?.name, item.contact?.name].filter(Boolean).join(' · ')
              return (
                <li key={item.id}>
                  <FollowUpCheckbox id={item.id} done={item.done} description={item.description} compact />
                  <div className="fu-main">
                    <p className="fu-text">{item.description}</p>
                    {to && (
                      <p className="s">
                        <Link to={to}>{on}</Link>
                      </p>
                    )}
                  </div>
                  <span className={`d${item.due === 'overdue' ? ' overdue' : ''}`}>
                    {item.due === 'overdue' && <span className="sr-only">Overdue, was due </span>}
                    {item.due === 'today' ? 'Today' : formatDate(item.follow_up_date, undefined, false)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
