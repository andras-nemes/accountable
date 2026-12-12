export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type ContactStatus = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email'

export interface Ref {
  id: number
  name: string
}

/** A person, by their Supabase user id (or a made-up teammate's), and their name. */
export interface PersonRef {
  id: string
  name: string
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface ListParams {
  q?: string
  sort?: string
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

export interface Organization {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  created_at: string
  updated_at: string
  /** Who added it and who last changed it */
  created_by: PersonRef
  updated_by: PersonRef
}

export interface OrganizationRow extends Organization {
  contacts: number
  open_deals: number
  open_value: number
}

export interface DealBrief {
  id: number
  name: string
  stage: Stage
  value: number
  probability: number
  close_date: string | null
  late: boolean
}

export interface ContactBrief {
  id: number
  name: string
  job_title: string | null
  email: string | null
  status: ContactStatus
}

export interface OrganizationDetail extends Organization {
  contacts: ContactBrief[]
  deals: DealBrief[]
}

export interface Contact {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: ContactStatus
  organization: Ref | null
  created_at: string
  updated_at: string
  /** Who added it and who last changed it */
  created_by: PersonRef
  updated_by: PersonRef
}

export interface ContactDetail extends Contact {
  deals: DealBrief[]
}

export interface Deal {
  id: number
  name: string
  stage: Stage
  value: number
  probability: number
  close_date: string | null
  position: number
  late: boolean
  organization: Ref | null
  contact: Ref | null
  created_at: string
  updated_at: string
  /** Who added it and who last changed it */
  created_by: PersonRef
  updated_by: PersonRef
}

export interface Activity {
  id: number
  type: ActivityType
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  contact: Ref | null
  deal: Ref | null
  created_at: string
  updated_at: string
  /** Who added it and who last changed it */
  created_by: PersonRef
  updated_by: PersonRef
}

export interface ActivityEntry extends Activity {
  kind: 'activity'
  at: string
}

export interface StageChangeEntry {
  kind: 'stage_change'
  id: number
  at: string
  from_stage: Stage
  to_stage: Stage
  description: string
  deal: Ref | null
  contact: Ref | null
}

export type TimelineEntry = ActivityEntry | StageChangeEntry

export interface PipelineColumn {
  stage: Stage
  label: string
  count: number
  value: number
  expected: number
  deals: Deal[]
  more: number
}

export interface Pipeline {
  today: string
  columns: PipelineColumn[]
  open: { count: number; value: number; expected: number; late: number }
}

export interface FollowUp extends Activity {
  due: 'overdue' | 'today' | 'upcoming'
}

export interface Dashboard {
  today: string
  headline: {
    won_value: number
    won_count: number
    open_value: number
    open_count: number
    late_count: number
    expected: number
    follow_ups: number
    overdue: number
    due_today: number
  }
  months: { month: string; value: number; count: number; current: boolean }[]
  revenue: { total: number; this_month: number; best_month: { month: string; value: number } | null }
  deals_won: { count: number; lost: number; win_rate: number | null; average: number | null }
  stages: { stage: Stage; label: string; count: number; value: number; expected: number }[]
  funnel: { stage: Stage; label: string; value: number; count: number; share: number }[]
  follow_ups: FollowUp[]
  recent: TimelineEntry[]
}

export type DeleteKind = 'organizations' | 'contacts' | 'deals' | 'activities'

export interface DeleteImpact {
  name: string
  contacts?: number
  deals?: number
  activities?: number
  stage_changes?: number
}
