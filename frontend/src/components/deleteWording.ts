import type { DeleteImpact, DeleteKind } from '../api/types'

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

function organizationConsequence(impact: DeleteImpact): string {
  const contacts = impact.contacts ?? 0
  const deals = impact.deals ?? 0
  if (!contacts && !deals) return 'It has no contacts or deals.'
  const kept = [
    contacts ? count(contacts, 'contact', 'contacts') : '',
    deals ? count(deals, 'deal', 'deals') : '',
  ].filter(Boolean)
  return `Its ${kept.join(' and ')} will be kept, with no organization.`
}

function contactConsequence(impact: DeleteImpact): string {
  const activities = impact.activities ?? 0
  const deals = impact.deals ?? 0
  const parts = [
    activities
      ? `Their ${count(activities, 'activity', 'activities')} will be deleted.`
      : 'They have no activities to delete.',
  ]
  if (deals) parts.push(`Their ${count(deals, 'deal', 'deals')} will be kept, with no main contact.`)
  return parts.join(' ')
}

function dealConsequence(impact: DeleteImpact): string {
  const activities = impact.activities ?? 0
  return activities
    ? `Its ${count(activities, 'activity', 'activities')} and stage history will be deleted.`
    : 'Its stage history will be deleted.'
}

/** What happens to the linked records, as the delete question says it. */
export function deleteConsequence(kind: DeleteKind, impact: DeleteImpact | undefined): string {
  if (kind === 'activities') return 'This activity will be deleted.'
  if (!impact) return ''
  if (kind === 'organizations') return organizationConsequence(impact)
  if (kind === 'contacts') return contactConsequence(impact)
  return dealConsequence(impact)
}

export const KIND_WORD: Record<DeleteKind, string> = {
  organizations: 'organization',
  contacts: 'contact',
  deals: 'deal',
  activities: 'activity',
}
