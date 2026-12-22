import type { Lead, Wig } from './types'
import { shortDate } from './dates'

export const num = (n: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n)
export const amount = (n: number, unit: string) => (unit ? `${num(n)} ${unit}` : num(n))
/** "1,200 € of 3,000 €", but "11 of 40 evenings" */
export const outOf = (v: number, to: number, unit: string): [string, string] => [unit.length > 2 ? num(v) : amount(v, unit), amount(to, unit)]
export const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`
export const wigLine = (w: Wig) =>
  w.lag_type === 'yesno' ? `${w.title} by ${shortDate(w.deadline)}` : `${w.title}, from ${num(w.from_value)} to ${amount(w.to_value, w.unit)} by ${shortDate(w.deadline)}`
/** "After lunch, move 5 € to savings" */
export const recipe = (l: Pick<Lead, 'anchor' | 'action'>) => (l.anchor ? `After ${l.anchor}, ${l.action}` : l.action.charAt(0).toUpperCase() + l.action.slice(1))
export const parseNum = (s: string) => {
  const t = s.trim().replace(/\s/g, '')
  // "1,5" is a decimal comma; "1,500" and "1.500,50" use separators.
  const norm = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, '') : /,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t
  return norm && !Number.isNaN(Number(norm)) ? Number(norm) : null
}
/** The identity line as the thing voted for: "I am someone who moves" */
export const vote = (identity: string, area: string) => (identity.trim() ? identity.trim().replace(/[.!]+$/, '') : area)
