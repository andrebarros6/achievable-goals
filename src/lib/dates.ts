import type { Day } from './types'

// Days are plain strings. All arithmetic runs in UTC so daylight saving never shifts a day.
const ms = (d: Day) => Date.parse(d + 'T00:00:00Z')
const DAY = 86_400_000

export const toDay = (d: Date): Day =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (d: Day, n: number): Day => new Date(ms(d) + n * DAY).toISOString().slice(0, 10)
export const diffDays = (a: Day, b: Day) => Math.round((ms(a) - ms(b)) / DAY) // a - b
export const dow = (d: Day) => new Date(ms(d)).getUTCDay()
export const yearOf = (d: Day) => Number(d.slice(0, 4))
export const monthOf = (d: Day) => d.slice(0, 7)
export const maxDay = (a: Day, b: Day) => (a > b ? a : b)
export const minDay = (a: Day, b: Day) => (a < b ? a : b)
export const nextMonday = (d: Day): Day => addDays(d, ((8 - dow(d)) % 7) || 7)
export const weekStart = (d: Day): Day => addDays(d, -((dow(d) + 6) % 7))
export const prevMonth = (m: string) => monthOf(addDays(m + '-01', -1))
export const monthEnd = (m: string): Day => addDays(monthOf(addDays(m + '-28', 5)) + '-01', -1)
export function* eachDay(from: Day, to: Day) { for (let d = from; d <= to; d = addDays(d, 1)) yield d }

const fmt = (d: Day, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }).format(ms(d))
export const longDate = (d: Day) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })
export const shortDate = (d: Day) => fmt(d, { day: 'numeric', month: 'short' })
export const fullDate = (d: Day) => fmt(d, { day: 'numeric', month: 'short', year: 'numeric' })
export const monthName = (m: string) => fmt(m + '-01', { month: 'long' })
export const monthShort = (m: string) => fmt(m + '-01', { month: 'short' })
export const monthYear = (d: Day) => fmt(d, { month: 'long', year: 'numeric' })
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
