import type { Dashboard } from '../../api/types'

const months = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']

export function makeDashboard(): Dashboard {
  return {
    today: '2026-12-05',
    headline: { won_value: 351500, won_count: 55, open_value: 266500, open_count: 11, late_count: 2, expected: 133245, follow_ups: 6, overdue: 3, due_today: 1 },
    months: months.map((month, i) => ({ month, value: (i + 1) * 1000, count: i % 3, current: i === 11 })),
    revenue: { total: 78000, this_month: 12000, best_month: { month: '2026-12', value: 12000 } },
    deals_won: { count: 12, lost: 4, win_rate: 0.75, average: 6500 },
    stages: [
      { stage: 'new', label: 'New', count: 3, value: 26700, expected: 2670 },
      { stage: 'qualified', label: 'Qualified', count: 3, value: 52300, expected: 13075 },
      { stage: 'proposal', label: 'Proposal', count: 3, value: 92500, expected: 46250 },
      { stage: 'negotiation', label: 'Negotiation', count: 2, value: 95000, expected: 71250 },
    ],
    funnel: [
      { stage: 'new', label: 'New', value: 1184000, count: 40, share: 1 },
      { stage: 'qualified', label: 'Qualified', value: 842000, count: 30, share: 0.71 },
      { stage: 'proposal', label: 'Proposal', value: 611000, count: 20, share: 0.52 },
      { stage: 'negotiation', label: 'Negotiation', value: 458000, count: 12, share: 0.39 },
      { stage: 'won', label: 'Won', value: 351500, count: 10, share: 0.3 },
    ],
    follow_ups: [
      { id: 1, type: 'note', description: 'Send the revised quote', occurred_at: '2026-11-30T09:00:00Z', follow_up_date: '2026-12-01', done: false, contact: { id: 5, name: 'Priya Shah' }, deal: { id: 9, name: 'Store rollout, phase 1' }, created_at: '', updated_at: '', due: 'overdue' },
      { id: 2, type: 'call', description: 'Confirm the renewal terms', occurred_at: '2026-12-01T09:00:00Z', follow_up_date: '2026-12-05', done: false, contact: null, deal: { id: 10, name: 'Three-year renewal' }, created_at: '', updated_at: '', due: 'today' },
      { id: 3, type: 'email', description: 'Send the site list', occurred_at: '2026-12-02T09:00:00Z', follow_up_date: '2026-12-08', done: false, contact: { id: 6, name: 'Dana Okafor' }, deal: null, created_at: '', updated_at: '', due: 'upcoming' },
    ],
    recent: [
      { kind: 'stage_change', id: 1, at: '2026-12-05T10:42:00Z', from_stage: 'proposal', to_stage: 'negotiation', description: 'Moved from Proposal to Negotiation', deal: { id: 11, name: 'Multi-site licence' }, contact: { id: 5, name: 'Priya Shah' } },
      { kind: 'activity', id: 7, at: '2026-12-04T09:15:00Z', type: 'call', description: 'Call: scanner options and pricing', occurred_at: '2026-12-04T09:15:00Z', follow_up_date: null, done: false, contact: { id: 6, name: 'Dana Okafor' }, deal: null, created_at: '', updated_at: '' },
    ],
  }
}
