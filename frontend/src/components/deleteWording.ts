import type { DeleteImpact, DeleteKind } from '../api/types'

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

/** What happens to the linked records, as the delete question says it. */
export function deleteConsequence(kind: DeleteKind, impact: DeleteImpact | undefined): string {
  if (kind === 'activities') return 'This activity will be deleted.'
  if (!impact) return ''
  if (kind === 'organizations') {
    const contacts = impact.contacts ?? 0
    const deals = impact.deals ?? 0
    if (!contacts && !deals) return 'It has no contacts or deals.'
    if (contacts && deals) return `Its ${count(contacts, 'contact', 'contacts')} and ${count(deals, 'deal', 'deals')} will be kept, with no organization.`
    const which = contacts ? count(contacts, 'contact', 'contacts') : count(deals, 'deal', 'deals')
    return `Its ${which} will be kept, with no organization.`
  }
  if (kind === 'contacts') {
    const activities = impact.activities ?? 0
    const deals = impact.deals ?? 0
    const parts = []
    parts.push(activities ? `Their ${count(activities, 'activity', 'activities')} will be deleted.` : 'They have no activities to delete.')
    if (deals) parts.push(`Their ${count(deals, 'deal', 'deals')} will be kept, with no main contact.`)
    return parts.join(' ')
  }
  const activities = impact.activities ?? 0
  return activities
    ? `Its ${count(activities, 'activity', 'activities')} and stage history will be deleted.`
    : 'Its stage history will be deleted.'
}

export const KIND_WORD: Record<DeleteKind, string> = {
  organizations: 'organization',
  contacts: 'contact',
  deals: 'deal',
  activities: 'activity',
}
