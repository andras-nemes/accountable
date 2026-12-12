/** Sample records, shaped as the API returns them, for page and component tests. */
import type {
  ActivityEntry,
  Contact,
  ContactDetail,
  Deal,
  OrganizationDetail,
  OrganizationRow,
  Page,
  Pipeline,
  Stage,
  StageChangeEntry,
} from '../api/types'

const CREATED = '2026-11-01T10:00:00Z'
export const PRIYA = { id: 'local-priya', name: 'Priya Shah' }
export const TOM = { id: 'local-tom', name: 'Tom Ellis' }

export function page<T>(items: T[], total = items.length): Page<T> {
  return { items, total, page: 1, page_size: 25 }
}

export function organizationRow(overrides: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id: 7,
    name: 'Kestrel Logistics',
    website: 'https://kestrel.example/',
    industry: 'Logistics',
    notes: null,
    created_at: CREATED,
    updated_at: CREATED,
    created_by: PRIYA,
    updated_by: PRIYA,
    contacts: 2,
    open_deals: 1,
    open_value: 18000,
    ...overrides,
  }
}

export function organizationDetail(overrides: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return {
    id: 7,
    name: 'Kestrel Logistics',
    website: 'https://kestrel.example',
    industry: 'Logistics',
    notes: 'Prefers calls\nafter 10am',
    created_at: CREATED,
    updated_at: CREATED,
    created_by: PRIYA,
    updated_by: PRIYA,
    contacts: [
      { id: 16, name: 'Tom Becker', job_title: 'Operations lead', email: 'tom@kestrel.example', status: 'customer' },
    ],
    deals: [
      {
        id: 9,
        name: 'Warehouse scanners',
        stage: 'proposal',
        value: 18000,
        probability: 50,
        close_date: '2026-11-20',
        late: true,
      },
      { id: 10, name: 'Fleet tracking', stage: 'new', value: 4000, probability: 10, close_date: null, late: false },
    ],
    ...overrides,
  }
}

export function contact(overrides: Partial<Contact> = {}): Contact {
  return {
    id: 16,
    name: 'Tom Becker',
    email: 'tom@kestrel.example',
    phone: '+1 555 0100',
    job_title: 'Operations lead',
    status: 'lead',
    organization: { id: 7, name: 'Kestrel Logistics' },
    created_at: CREATED,
    updated_at: CREATED,
    created_by: PRIYA,
    updated_by: PRIYA,
    ...overrides,
  }
}

export function contactDetail(overrides: Partial<ContactDetail> = {}): ContactDetail {
  return { ...contact(), deals: organizationDetail().deals.slice(0, 1), ...overrides }
}

export function deal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 9,
    name: 'Warehouse scanners',
    stage: 'proposal',
    value: 18000,
    probability: 50,
    close_date: '2027-01-15',
    position: 1024,
    late: false,
    organization: { id: 7, name: 'Kestrel Logistics' },
    contact: { id: 16, name: 'Tom Becker' },
    created_at: CREATED,
    updated_at: CREATED,
    created_by: PRIYA,
    updated_by: PRIYA,
    ...overrides,
  }
}

export function activityEntry(overrides: Partial<ActivityEntry> = {}): ActivityEntry {
  return {
    kind: 'activity',
    id: 31,
    type: 'call',
    description: 'Talked through the quote',
    occurred_at: '2026-12-01T15:00:00Z',
    at: '2026-12-01T15:00:00Z',
    follow_up_date: null,
    done: false,
    contact: { id: 16, name: 'Tom Becker' },
    deal: { id: 9, name: 'Warehouse scanners' },
    created_at: CREATED,
    updated_at: CREATED,
    created_by: PRIYA,
    updated_by: PRIYA,
    ...overrides,
  }
}

export function stageChangeEntry(overrides: Partial<StageChangeEntry> = {}): StageChangeEntry {
  return {
    kind: 'stage_change',
    id: 4,
    at: '2026-11-28T09:00:00Z',
    from_stage: 'qualified',
    to_stage: 'proposal',
    description: 'Moved from Qualified to Proposal',
    deal: { id: 9, name: 'Warehouse scanners' },
    contact: { id: 16, name: 'Tom Becker' },
    ...overrides,
  }
}

const LABELS: Record<Stage, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

/** A small board: one late deal in New, one in Proposal, one won, and Lost with more than it shows. */
export function pipeline(today: string): Pipeline {
  const cards: Record<Stage, Deal[]> = {
    new: [
      deal({
        id: 1,
        name: 'Fleet tracking',
        stage: 'new',
        value: 4000,
        probability: 10,
        late: true,
        close_date: '2026-01-02',
      }),
    ],
    qualified: [],
    proposal: [deal({ id: 2, name: 'Warehouse scanners', close_date: null, organization: null, contact: null })],
    negotiation: [],
    won: [deal({ id: 3, name: 'Data migration', stage: 'won', value: 22000, probability: 100, close_date: today })],
    lost: [deal({ id: 4, name: 'Loyalty app', stage: 'lost', value: 15500, probability: 0, close_date: '2025-06-01' })],
  }
  const columns = (Object.keys(cards) as Stage[]).map((stage) => {
    const value = cards[stage].reduce((sum, d) => sum + d.value, 0)
    const more = stage === 'lost' ? 3 : 0
    return {
      stage,
      label: LABELS[stage],
      count: cards[stage].length + more,
      value,
      expected: cards[stage].reduce((sum, d) => sum + (d.value * d.probability) / 100, 0),
      deals: cards[stage],
      more,
    }
  })
  return { today, columns, open: { count: 2, value: 22000, expected: 9400, late: 1 } }
}
