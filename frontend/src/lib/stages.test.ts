// @vitest-environment node
// Plain functions, no page needed, so these tests skip jsdom.
import shared from '../../../testdata/stage_probabilities.json'
import { isLate, STAGES, USUAL_PROBABILITY } from './stages'

describe('stages', () => {
  it('uses the same usual probabilities as the backend', () => {
    expect(USUAL_PROBABILITY).toEqual(shared)
    expect(STAGES).toEqual(Object.keys(shared))
  })

  it('marks open deals past their close date as late', () => {
    expect(isLate('proposal', '2026-12-04', '2026-12-05')).toBe(true)
    expect(isLate('proposal', '2026-12-05', '2026-12-05')).toBe(false)
    expect(isLate('won', '2026-01-01', '2026-12-05')).toBe(false)
    expect(isLate('new', null, '2026-12-05')).toBe(false)
  })
})
