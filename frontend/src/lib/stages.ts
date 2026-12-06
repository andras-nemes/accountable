import type { Stage } from '../api/types'

/** The stages, their colours and usual probabilities. The backend decides; this copy fills in forms. */

export const STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']
export const OPEN_STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation']

export const STAGE_LABELS: Record<Stage, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
}

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
}

/** fill: the stage colour; text: a shade that meets 4.5:1 on white; tint: badge background; onFill: text on the fill. */
export const STAGE_COLORS: Record<Stage, { fill: string; text: string; tint: string; onFill: string; onDark: string }> =
  {
    new: { fill: '#06D6A0', text: '#047A5C', tint: '#D3F7EC', onFill: '#073B4C', onDark: '#06D6A0' },
    qualified: { fill: '#FFC145', text: '#8C5E00', tint: '#FFF0CC', onFill: '#073B4C', onDark: '#FFC145' },
    proposal: { fill: '#F78C6B', text: '#A8452A', tint: '#FDE2D9', onFill: '#073B4C', onDark: '#F78C6B' },
    negotiation: { fill: '#118AB2', text: '#0B6A8A', tint: '#D4EBF3', onFill: '#FFFFFF', onDark: '#3FB6DD' },
    won: { fill: '#073B4C', text: '#073B4C', tint: '#DCE6E9', onFill: '#FFFFFF', onDark: '#CDD8DB' },
    lost: { fill: '#9DB0B6', text: '#4E6B75', tint: '#E6ECEE', onFill: '#073B4C', onDark: '#9DB0B6' },
  }

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage)
}

/** Late: still open, and the close date is before today. */
export function isLate(stage: Stage, closeDate: string | null, today: string): boolean {
  return isOpen(stage) && closeDate !== null && closeDate < today
}

export const STATUS_LABELS = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' } as const
export const TYPE_LABELS = { note: 'Note', call: 'Call', email: 'Email' } as const
