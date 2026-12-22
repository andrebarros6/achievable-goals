// Rewards for yourself (6.11). Worked out from check-ins and numbers only, never from free text.
import { addDays, dow, eachDay, minDay, monthEnd, monthName, monthOf, prevMonth, yearOf } from './dates'
import { amount, num, plural } from './format'
import { addScores, consistency, dotFor, isPlanned, milestoneDates, type Log } from './rules'
import type { Checkin, Day, LagEntry, Lead, Wig } from './types'

export interface MyStep { lead: Lead; log: Log; area: string }
export interface MyWig { wig: Wig; entries: LagEntry[]; area: string }
export interface YearData {
  year: number; today: Day; steps: MyStep[]; wigs: MyWig[]
  /** My own check-ins, any step, any time */
  checkins: Checkin[]
  committedAt: Day | null; journeyDone: Day | null
}

/** A plan made in December already collects votes, so its year starts with the first of them. */
export const yearStart = (y: number, firstDay: Day | undefined): Day =>
  firstDay && yearOf(firstDay) === y - 1 && firstDay >= `${y - 1}-12-01` ? firstDay : `${y}-01-01`

const isVote = (c: Checkin) => c.result !== 'skipped'
const byDate = (a: Checkin, b: Checkin) => (a.date === b.date ? (a.done_at < b.done_at ? -1 : 1) : a.date < b.date ? -1 : 1)

export function votesOf(d: YearData): Checkin[] {
  const first = d.checkins.reduce<Day | undefined>((m, c) => (!m || c.date < m ? c.date : m), undefined)
  const from = yearStart(d.year, first)
  return d.checkins.filter((c) => isVote(c) && c.date >= from && c.date <= `${d.year}-12-31`).sort(byDate)
}

/** Days when a step was done right after a missed one. */
export function comebacks(s: MyStep, today: Day): Day[] {
  const out: Day[] = []
  for (const [day, r] of s.log) {
    if (r === 'skipped') continue
    for (let d = addDays(day, -1); d > s.lead.start_date && d > addDays(day, -8); d = addDays(d, -1)) {
      const dot = dotFor(s.lead, s.log, d, today)
      if (dot === 'missed') { out.push(day); break }
      if (dot === 'done' || dot === 'floor') break
    }
  }
  return out.sort()
}

// The year path
export interface Mark { at: number; kind: 'journey' | 'milestone' | 'next' | 'rest'; title: string; detail: string }
export function yearPath(d: YearData) {
  const votes = votesOf(d)
  let ahead = 0
  for (const s of d.steps) for (const day of eachDay(addDays(d.today, 1), `${d.year}-12-31`)) if (isPlanned(s.lead, day)) ahead++
  const total = Math.max(votes.length + ahead, 60)
  const pos = (day: Day) => votes.filter((v) => v.date <= day).length / total
  const marks: Mark[] = []
  if (d.journeyDone) marks.push({ at: pos(d.journeyDone), kind: 'journey', title: 'Designed my year', detail: d.journeyDone })
  for (const w of d.wigs) for (const m of milestoneDates(w.wig, w.entries))
    marks.push({ at: pos(m.date), kind: 'milestone', title: w.wig.lag_type === 'yesno' ? w.wig.title : `${w.wig.title}: ${amount(m.value, w.wig.unit)}`, detail: m.date })
  for (const c of d.checkins) if (c.result === 'skipped' && yearOf(c.date) === d.year) marks.push({ at: pos(c.date), kind: 'rest', title: 'Rest day', detail: c.date })
  const months: { at: number; month: string }[] = []
  for (let i = 1; i <= 12; i++) {
    const m = `${d.year}-${String(i).padStart(2, '0')}`
    if (m > monthOf(d.today)) break
    if (votes.length && m >= monthOf(votes[0].date)) months.push({ at: votes.filter((v) => v.date < m + '-01').length / total, month: m })
  }
  return { grown: votes.length / total, votes: votes.length, marks: marks.sort((a, b) => a.at - b.at), months }
}

// Monthly recap, "you vs past you"
export interface Recap { month: string; title: string; lead: string; rows: { k: string; v: string }[]; note: string; votes: number }
export function recap(d: YearData, month: string): Recap | null {
  const prev = prevMonth(month)
  const inMonth = (m: string) => d.checkins.filter((c) => isVote(c) && monthOf(c.date) === m)
  const now = inMonth(month), before = inMonth(prev)
  if (!now.length && !before.length) return null
  const name = monthName(month), prevName = monthName(prev)
  const has = before.length > 0
  const lower = has && now.length < before.length
  const rows = [{ k: 'Votes cast', v: has ? `${num(now.length)} (${prevName} ${num(before.length)})` : num(now.length) }]
  const areas = [...new Set(d.steps.map((s) => s.area))]
  for (const a of areas) {
    const score = (m: string) => addScores(d.steps.filter((s) => s.area === a).map((s) => consistency(s.lead, s.log, m + '-01', monthEnd(m), d.today)))
    const n = score(month), p = score(prev)
    if (n.total) rows.push({ k: a, v: `${n.done} of ${n.total} steps` + (p.total ? ` (${prevName} ${p.done} of ${p.total})` : '') })
  }
  for (const w of d.wigs) {
    const got = w.wig.lag_type === 'sum' ? w.entries.filter((e) => monthOf(e.date) === month).reduce((s, e) => s + e.value, 0) : 0
    const ms = milestoneDates(w.wig, w.entries).filter((m) => monthOf(m.date) === month).length
    if (got || ms) rows.push({ k: w.wig.title, v: [got && `${got > 0 ? '+' : ''}${amount(got, w.wig.unit)}`, ms && plural(ms, 'milestone')].filter(Boolean).join(' · ') })
  }
  const back = d.steps.flatMap((s) => comebacks(s, d.today)).filter((x) => monthOf(x) === month).length
  if (back) rows.push({ k: 'Comebacks after a miss', v: num(back) })
  const floors = now.filter((c) => c.result === 'floor').length
  const partOf = new Map(d.steps.map((s) => [s.lead.id, s.lead.part]))
  const parts = { morning: 0, afternoon: 0, evening: 0 }
  for (const c of now) { const p = partOf.get(c.lead_id); if (p) parts[p]++ }
  const top = (Object.entries(parts) as [string, number][]).sort((a, b) => b[1] - a[1])[0]
  const note = lower ? 'Want to make one step smaller? Small steps still count as full votes.'
    : floors >= 3 ? `The 2-minute version saved ${plural(floors, 'day')} this month.`
    : top[1] > now.length / 2 ? `Most of your votes came in the ${top[0]}. That time of day works well for you.`
    : 'Small actions, done most days, add up.'
  return {
    month, votes: now.length, rows, note,
    title: lower ? `${name}: ${plural(now.length, 'vote')} in a hard month` : has ? `${name}: ${plural(now.length, 'vote')}, ${now.length === before.length ? 'the same as' : `up from ${num(before.length)} in`} ${prevName}` : `${name}: your first ${plural(now.length, 'vote')}`,
    lead: lower ? `You still showed up ${plural(now.length, 'time')}${back ? `, and came back after a miss ${plural(back, 'time')}` : ''}.` : has ? 'More votes for who you want to become.' : 'This is where your comparison with yourself begins.',
  }
}
/** Finished months with something to show, newest first. */
export function recapMonths(d: YearData): string[] {
  const first = d.checkins.filter(isVote).map((c) => c.date).sort()[0]
  if (!first) return []
  const out: string[] = []
  for (let m = prevMonth(monthOf(d.today)); m >= monthOf(first); m = prevMonth(m)) out.push(m)
  return out
}

// Badges. None of them counts days in a row, and none is ever lost.
export interface Badge { id: string; icon: string; name: string; earned: Day | null; progress?: { n: number; of: number } }
export function badges(d: YearData): Badge[] {
  const mine = d.checkins.filter(isVote).sort(byDate)
  const steps = new Set(d.steps.map((s) => s.lead.id))
  const nth = (list: Day[], n: number) => list[n - 1] ?? null
  const counted = (id: string, icon: string, name: string, list: Day[], of: number): Badge => ({ id, icon, name, earned: nth(list, of), progress: { n: Math.min(list.length, of), of } })
  const floors = mine.filter((c) => c.result === 'floor').map((c) => c.date)
  const back = d.steps.flatMap((s) => comebacks(s, d.today)).sort()
  const votes = votesOf(d).map((c) => c.date)
  const out: Badge[] = [
    { id: 'journey', icon: '7/7', name: 'Designed my year', earned: d.journeyDone },
    { id: 'first', icon: '1', name: 'First vote', earned: mine.find((c) => steps.has(c.lead_id))?.date ?? null },
    counted('small10', '2m', 'Small wins x10', floors, 10),
    counted('back5', '↺5', 'Came back x5', back, 5),
    counted('v100', '100', 'Votes x100', votes, 100),
    { id: 'twice', icon: 'M', name: 'Never missed twice', earned: neverTwice(d) },
    counted('small50', '2m', 'Small wins x50', floors, 50),
    counted('back25', '↺25', 'Came back x25', back, 25),
    counted('v500', '500', 'Votes x500', votes, 500),
    counted('v1000', '1k', 'Votes x1,000', votes, 1000),
    { id: 'grown', icon: '+1%', name: 'Grown', earned: d.steps.map((s) => s.lead.grown_at).filter((x): x is Day => !!x).sort()[0] ?? null },
    { id: 'fresh', icon: '☀', name: 'Fresh start', earned: freshStart(d.steps) },
  ]
  for (const w of d.wigs) {
    const ms = milestoneDates(w.wig, w.entries)
    if (ms.length) out.push({ id: 'ms-' + w.wig.id, icon: `×${ms.length}`, name: `${w.area} ${ms.length === 1 ? 'milestone' : 'milestones'}`, earned: ms.at(-1)!.date })
  }
  return out
}
function freshStart(steps: MyStep[]): Day | null {
  const found: Day[] = []
  for (const s of steps) for (const p of s.lead.pauses) {
    if (addDays(p.from, 6) > p.to) continue
    const next = [...s.log].filter(([d, r]) => r !== 'skipped' && d > p.to).map(([d]) => d).sort()[0]
    if (next) found.push(next)
  }
  return found.sort()[0] ?? null
}
function neverTwice(d: YearData): Day | null {
  const first = d.steps.map((s) => s.lead.start_date).sort()[0]
  if (!first) return null
  for (let m = monthOf(first); m < monthOf(d.today); m = monthOf(addDays(monthEnd(m), 1))) {
    if (first > m + '-01') continue
    let ok = false
    const clean = d.steps.every((s) => {
      let run = 0
      for (const day of eachDay(m + '-01', minDay(monthEnd(m), d.today))) {
        const dot = dotFor(s.lead, s.log, day, d.today)
        if (dot === 'missed') { if (++run > 1) return false } else if (dot === 'done' || dot === 'floor') { run = 0; ok = true }
      }
      return true
    })
    if (clean && ok) return monthEnd(m)
  }
  return null
}
export const reviewDue = (today: Day, reviewDay: number, dates: Day[]) => {
  const last = addDays(today, -((dow(today) - reviewDay + 7) % 7))
  return today <= addDays(last, 1) && !dates.some((x) => x >= last)
}
