// @vitest-environment node
// Plain functions, no page needed, so these tests skip jsdom.
import type { Deal } from '../../api/types'
import { matchesFind } from './Board'

const deal = {
  id: 1,
  name: 'Store rollout, phase 1',
  stage: 'qualified',
  value: 1,
  probability: 25,
  close_date: null,
  position: 0,
  late: false,
  organization: { id: 2, name: 'Pepper & Pine' },
  contact: { id: 3, name: 'Priya Shah' },
  created_at: '',
  updated_at: '',
} as Deal

describe('Find a deal', () => {
  it('matches the name, organization or main contact, case ignored', () => {
    expect(matchesFind(deal, 'ROLLOUT')).toBe(true)
    expect(matchesFind(deal, 'pepper')).toBe(true)
    expect(matchesFind(deal, 'priya')).toBe(true)
    expect(matchesFind(deal, 'kestrel')).toBe(false)
  })
  it('matches everything when empty', () => {
    expect(matchesFind(deal, '  ')).toBe(true)
  })
})
