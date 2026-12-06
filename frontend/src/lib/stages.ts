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

export type StageColors = { fill: string; text: string; tint: string; bar: string; onBar: string; onHero: string }

/** Each stage's colours, as tokens from styles/tokens.css, so they follow light and dark mode. */
function stageColors(stage: Stage): StageColors {
  const token = (part: string) => `var(--stage-${stage}${part})`
  return {
    fill: token(''),
    text: token('-text'),
    tint: token('-tint'),
    bar: token('-bar'),
    onBar: token('-on-bar'),
    onHero: token('-on-hero'),
  }
}

/** fill: the stage colour; text: small text in it; tint: a badge behind that text; bar: a bar with
 * text on it, in onBar; onHero: the stage on a Midnight panel. */
export const STAGE_COLORS = Object.fromEntries(STAGES.map((s) => [s, stageColors(s)])) as Record<Stage, StageColors>

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage)
}

/** Late: still open, and the close date is before today. */
export function isLate(stage: Stage, closeDate: string | null, today: string): boolean {
  return isOpen(stage) && closeDate !== null && closeDate < today
}

export const STATUS_LABELS = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' } as const
export const TYPE_LABELS = { note: 'Note', call: 'Call', email: 'Email' } as const
