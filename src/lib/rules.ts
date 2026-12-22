// The rules behind the screens. Section numbers refer to docs/SPEC.md. Everything here is pure.
import { addDays, diffDays, dow, eachDay, maxDay, minDay, weekStart } from './dates'
import type { Checkin, Day, LagEntry, Lead, LifetimeGoal, Result, Wig } from './types'

export type Dot = 'done' | 'floor' | 'rest' | 'missed' | 'today' | 'none'
/** Check-ins of one person on one step, by day. */
export type Log = Map<Day, Result>

export const logOf = (checkins: Checkin[], leadId: string, userId: string): Log =>
  new Map(checkins.filter((c) => c.lead_id === leadId && c.user_id === userId).map((c) => [c.date, c.result]))

export const isPaused = (l: Lead, d: Day) => l.pauses.some((p) => d >= p.from && d <= p.to)
export const isPlanned = (l: Lead, d: Day) => l.status === 'active' && d >= l.start_date && l.days.includes(dow(d)) && !isPaused(l, d)

/** What a day looks like in the dot grid. The first day never counts as a miss, and today is still open. */
export function dotFor(l: Lead, log: Log, d: Day, today: Day): Dot {
  const r = log.get(d)
  if (r) return r === 'full' ? 'done' : r === 'floor' ? 'floor' : 'rest'
  if (d > today || d < l.start_date || !l.days.includes(dow(d)) || isPaused(l, d)) return 'none'
  if (d === today) return 'today'
  return d === l.start_date ? 'none' : 'missed'
}

// 6.1 Never miss twice
export function missRun(l: Lead, log: Log, today: Day): number {
  let n = 0
  for (let d = addDays(today, -1); d > l.start_date && d > addDays(today, -60); d = addDays(d, -1)) {
    const dot = dotFor(l, log, d, today)
    if (dot === 'done' || dot === 'floor') break
    if (dot === 'missed') n++
  }
  return n
}
export const REST_PER_WEEK = 1
export const restLeft = (log: Log, today: Day) => {
  const from = weekStart(today)
  let used = 0
  for (const [d, r] of log) if (r === 'skipped' && d >= from && d <= addDays(from, 6)) used++
  return Math.max(0, REST_PER_WEEK - used)
}

// 6.2 Consistency
export interface Score { done: number; total: number }
export function consistency(l: Lead, log: Log, from: Day, to: Day, today: Day): Score {
  let done = 0, total = 0
  for (const d of eachDay(maxDay(from, l.start_date), minDay(to, today))) {
    const dot = dotFor(l, log, d, today)
    if (dot === 'done' || dot === 'floor') { done++; total++ } else if (dot === 'missed') total++
  }
  return { done, total }
}
export const last30 = (l: Lead, log: Log, today: Day) => consistency(l, log, addDays(today, -29), today, today)
export const previous30 = (l: Lead, log: Log, today: Day) => consistency(l, log, addDays(today, -59), addDays(today, -30), today)
export const addScores = (s: Score[]): Score => s.reduce((a, b) => ({ done: a.done + b.done, total: a.total + b.total }), { done: 0, total: 0 })
export const pct = (s: Score) => (s.total ? Math.round((s.done / s.total) * 100) : 0)

// Lag measure
export const sortEntries = (e: LagEntry[]) => [...e].sort((a, b) => (a.date === b.date ? (a.id < b.id ? -1 : 1) : a.date < b.date ? -1 : 1))
export function currentValue(w: Wig, entries: LagEntry[]): number {
  if (w.lag_type === 'sum') return round(w.from_value + entries.reduce((s, e) => s + e.value, 0))
  const last = sortEntries(entries).at(-1)
  return last ? last.value : w.from_value
}
const round = (n: number) => Math.round(n * 1000) / 1000
/** Share of the way from start to target, 0 to 1. Works for goals that go down too. */
export const fraction = (w: Wig, value: number) => {
  const range = w.to_value - w.from_value
  return range === 0 ? 1 : Math.min(1, Math.max(0, (value - w.from_value) / range))
}

// 6.3 Pace
export interface Pace { expected: number; label: string }
export function pace(w: Wig, value: number, today: Day): Pace {
  const total = Math.max(1, diffDays(w.deadline, w.start_date))
  const elapsed = Math.min(total, Math.max(0, diffDays(today, w.start_date)))
  const expected = elapsed / total
  const now = fraction(w, value)
  let label: string
  if (now >= 1) label = 'Reached'
  else if (now === 0 && expected <= 0.05) label = 'Just starting'
  else if (now > expected) label = 'Ahead of pace'
  else if (expected - now <= 0.05) label = 'On pace'
  else {
    const weeks = Math.max(1, Math.round(((expected - now) * total) / 7))
    label = `${weeks} ${weeks === 1 ? 'week' : 'weeks'} behind pace`
  }
  return { expected, label }
}

// 6.4 Milestones
export function milestones(w: Wig): number[] {
  if (w.lag_type === 'yesno') return [w.to_value]
  const range = Math.abs(w.to_value - w.from_value)
  if (!range) return [w.to_value]
  const raw = range / 6
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw - 1e-9)!
  const [lo, hi] = [Math.min(w.from_value, w.to_value), Math.max(w.from_value, w.to_value)]
  const out: number[] = []
  for (let k = Math.floor(lo / step) + 1; k * step < hi - 1e-9; k++) {
    const v = round(k * step)
    // Leave out a milestone that sits right next to the start or the finish.
    if (v - lo >= step * 0.2 - 1e-9 && hi - v >= step * 0.2 - 1e-9) out.push(v)
  }
  if (w.to_value < w.from_value) out.reverse()
  return [...out, w.to_value]
}
export const reached = (w: Wig, value: number, milestone: number) => (w.to_value >= w.from_value ? value >= milestone : value <= milestone)
/** The day each milestone was first reached. Once reached it stays reached. */
export function milestoneDates(w: Wig, entries: LagEntry[]): { value: number; date: Day }[] {
  const ms = milestones(w)
  const out: { value: number; date: Day }[] = []
  let v = w.from_value
  for (const e of sortEntries(entries)) {
    v = w.lag_type === 'sum' ? round(v + e.value) : e.value
    while (out.length < ms.length && reached(w, v, ms[out.length])) out.push({ value: ms[out.length], date: e.date })
  }
  return out
}

// 6.5 Growing a habit, offered once per size
export function readyToGrow(l: Lead, log: Log, today: Day): boolean {
  const since = l.grown_at ?? l.start_date
  if (l.kind !== 'step' || l.status !== 'active' || (l.grow_asked_at && l.grow_asked_at >= since)) return false
  const days = diffDays(today, since)
  if (days < 28) return false
  const s = consistency(l, log, addDays(today, -27), today, today)
  return s.total >= 4 && (s.done / s.total >= 0.8 || (days >= 66 && s.done / s.total >= 0.5))
}

// 6.8 Alignment
export interface AlignmentRow { goal: LifetimeGoal; score: Score; hasStep: boolean }
export function alignment(goals: LifetimeGoal[], stepsOf: (goalId: string) => { lead: Lead; log: Log }[], today: Day, shift = 0) {
  const to = addDays(today, -shift)
  const rows: AlignmentRow[] = goals.filter((g) => g.status === 'active').map((goal) => {
    const steps = stepsOf(goal.id).filter((s) => s.lead.start_date <= to)
    return { goal, hasStep: steps.length > 0, score: addScores(steps.map((s) => consistency(s.lead, s.log, addDays(to, -29), to, today))) }
  })
  const value = rows.length ? Math.round(rows.reduce((s, r) => s + (r.score.total ? (r.score.done / r.score.total) * 100 : 0), 0) / rows.length) : null
  return { rows, value, counted: rows.reduce((s, r) => s + r.score.total, 0) }
}
