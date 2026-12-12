/**
 * Initials from a person's name: the first letter of its first and last parts, in capitals, where
 * parts are split at spaces, dots, hyphens and underscores. "Priya Shah" and `priya.shah` are both
 * "PS"; a name of one part gives one letter.
 */
export function initials(name: string): string {
  const parts = name.split(/[\s._-]+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0]
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toLocaleUpperCase()
}
