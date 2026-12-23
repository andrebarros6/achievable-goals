// Turns the raw rows into what the screens show.
import { useEffect, useMemo, useState } from 'react'
import { addDays, diffDays, toDay, yearOf } from '../lib/dates'
import { currentValue, isPlanned, missRun, type Log } from '../lib/rules'
import { votesOf, type MyStep, type YearData } from '../lib/rewards'
import { MOST_GOALS } from '../lib/sky'
import type { Area, Checkin, Day, Lead, Rating, Wig } from '../lib/types'
import { useStore, type State } from './store'

export function useToday(): Day {
  const [d, setD] = useState(() => toDay(new Date()))
  useEffect(() => {
    const tick = () => setD(toDay(new Date()))
    const t = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick) }
  }, [])
  return d
}

const group = <T,>(list: T[], key: (t: T) => string) => {
  const m = new Map<string, T[]>()
  for (const x of list) { const k = key(x); const g = m.get(k); if (g) g.push(x); else m.set(k, [x]) }
  return m
}

export function buildModel(s: State, today: Day) {
  const { me, rows } = s
  const all = <K extends keyof State['rows']>(t: K) => Object.values(rows[t]) as State['rows'][K][string][]
  const couple = all('couples')[0] ?? null
  const partnerId = couple ? (couple.member_a === me ? couple.member_b : couple.member_a) : null
  const partnerName = partnerId ? rows.profiles[partnerId]?.name || 'Your partner' : 'Your partner'
  const myName = rows.profiles[me]?.name || 'Me'
  const settings = rows.settings[me]
  const journey = rows.journeys[me] ?? null
  const coupleMode = !!couple || !!settings?.couple_mode

  // In December people design the year ahead, unless they are already living in a plan for this one.
  const y = yearOf(today)
  const hasPlan = (yr: number) => all('areas').some((a) => a.year === yr && a.owner_id === me && a.active)
  const year = today.slice(5, 7) === '12' && !hasPlan(y) ? y + 1 : y

  const byPos = (a: { position: number }, b: { position: number }) => a.position - b.position
  const areas = all('areas').filter((a) => a.year === year).sort(byPos)
  const wigs = all('wigs').filter((w) => !w.archived)
  const wigOf = new Map(wigs.map((w) => [w.area_id, w]))
  const entries = group(all('lag_entries'), (e) => e.wig_id)
  const leadsOf = group(all('leads').filter((l) => l.status !== 'archived' && l.wig_id), (l) => l.wig_id!)
  const checkins = all('checkins')
  const logs = new Map<string, Log>()
  for (const c of checkins) {
    const k = c.lead_id + '|' + c.user_id
    let m = logs.get(k)
    if (!m) logs.set(k, (m = new Map()))
    m.set(c.date, c.result)
  }
  const log = (lead: string, user: string): Log => logs.get(lead + '|' + user) ?? new Map()

  const isMine = (a: Area) => a.owner_id === me
  const canEdit = (a: Area) => isMine(a) || a.sharing === 'ours'
  const doesIt = (l: Lead, who: string) => l.everyone || l.assignee === who
  const activeAreas = areas.filter((a) => a.active)
  const myAreas = activeAreas.filter(canEdit)

  const reflect = rows.leads['reflect:' + me]
  const areaOfWig = new Map(wigs.map((w) => [w.id, areas.find((a) => a.id === w.area_id)]))
  const mySteps: (MyStep & { a: Area | null })[] = []
  for (const a of myAreas) {
    const w = wigOf.get(a.id)
    for (const l of (w && leadsOf.get(w.id)) ?? []) if (doesIt(l, me)) mySteps.push({ lead: l, log: log(l.id, me), area: a.name, a })
  }
  const todaySteps = [
    ...(reflect && reflect.status === 'active' ? [{ lead: reflect, log: log(reflect.id, me), area: 'Design your year', a: null }] : []),
    ...mySteps,
  ].filter((x) => isPlanned(x.lead, today) || x.log.has(today))
    .sort((p, q) => (p.lead.remind_at < q.lead.remind_at ? -1 : p.lead.remind_at > q.lead.remind_at ? 1 : 0))
  const missed = mySteps.filter((x) => isPlanned(x.lead, today) && !x.log.has(today))
    .map((x) => ({ ...x, run: missRun(x.lead, x.log, today) })).filter((x) => x.run > 0)

  const ratings = group(all('ratings').filter((r) => r.owner_id === me).sort((a, b) => (a.date < b.date ? -1 : 1)), (r) => r.area_id)
  const goals = all('lifetime_goals').filter((g) => g.owner_id === me && g.status !== 'retired').sort(byPos)
  const partnerGoals = all('lifetime_goals').filter((g) => g.owner_id === partnerId && g.status !== 'retired').sort(byPos)
  const goalOf = (w: Wig) => (w.owner_id === me ? w.lifetime_goal_id : w.partner_goal_id)
  const stepsForGoal = (goalId: string) => myAreas.flatMap((a) => {
    const w = wigOf.get(a.id)
    if (!w || goalOf(w) !== goalId) return []
    return (leadsOf.get(w.id) ?? []).filter((l) => l.status === 'active').map((l) => ({ lead: l, log: log(l.id, doesIt(l, me) ? me : l.assignee ?? me) }))
  })

  const myCheckins: Checkin[] = checkins.filter((c) => c.user_id === me)
  const daysDone = journey ? Object.keys(journey.days_done).map(Number) : []
  const yearData: YearData = {
    year, today, steps: mySteps, checkins: myCheckins,
    wigs: myAreas.flatMap((a) => { const w = wigOf.get(a.id); return w ? [{ wig: w, entries: entries.get(w.id) ?? [], area: a.name }] : [] }),
    committedAt: journey?.committed_at ?? null, journeyDone: daysDone.length >= 7 ? journey!.days_done['7'] : null,
  }
  // One star per daily step. Steps put away keep their star if they were ever done this year.
  const daysOf = group(votesOf(yearData), (c) => c.lead_id)
  const skyGoals = goals.filter((g) => g.text.trim()).slice(0, MOST_GOALS)
  const stars = all('leads').filter((l) => l.kind === 'step' && l.status !== 'draft').flatMap((l) => {
    const w = l.wig_id ? rows.wigs[l.wig_id] : null, a = w && areas.find((x) => x.id === w.area_id), days = daysOf.get(l.id)?.length ?? 0
    if (!w || !a || !canEdit(a) || (!days && !(doesIt(l, me) && l.status === 'active' && a.active && !w.archived))) return []
    return [{ lead: l, days, goal: skyGoals.findIndex((g) => g.id === goalOf(w)), lit: ['full', 'floor'].includes(log(l.id, me).get(today) ?? '') }]
  }).sort((p, q) => (p.lead.start_date + p.lead.remind_at + p.lead.id < q.lead.start_date + q.lead.remind_at + q.lead.id ? -1 : 1))
  return {
    me, today, year, stars, skyGoals, couple, coupleMode, partnerId, partnerName, myName, settings, journey, daysDone,
    lifeDesign: rows.life_designs[me] ?? null,
    plan: all('plans').find((p) => p.owner_id === me && p.year === year) ?? null,
    areas, activeAreas, myAreas, isMine, canEdit, wigOf, areaOfWig, leadsOf, log, doesIt, goalOf, stepsForGoal,
    entries: (w: Wig) => entries.get(w.id) ?? [],
    value: (w: Wig) => currentValue(w, entries.get(w.id) ?? []),
    reflect, mySteps, todaySteps, missed, ratings, goals, partnerGoals, yearData, checkins,
    cheers: all('cheers'), reviews: all('reviews').sort((a, b) => (a.date < b.date ? 1 : -1)),
    nameOf: (id: string | null) => (id === me ? myName : id && id === partnerId ? partnerName : 'Earlier'),
    /** A plan is "live" once there is at least one step that has been switched on. */
    live: mySteps.some((x) => x.lead.status === 'active') || !!journey?.committed_at,
  }
}
export type Model = ReturnType<typeof buildModel>

export function useModel(): Model {
  const s = useStore()
  const today = useToday()
  return useMemo(() => buildModel(s, today), [s, today])
}

/** Latest rating, and the one to compare it with. */
export function ratingPair(list: Rating[] | undefined, today: Day, cmp: 'year' | 'start', year: number) {
  if (!list?.length) return null
  const now = list.at(-1)!
  const yearAgo = addDays(today, -365)
  const then = cmp === 'year' ? list.filter((r) => r.date <= yearAgo).at(-1) ?? list[0] : list.find((r) => r.date >= `${year}-01-01`) ?? list[0]
  return { now, then }
}
export const ratingsDue = (m: Model) => {
  const dates = [...m.ratings.values()].flat().map((r) => r.date).sort()
  return dates.length > 0 && diffDays(m.today, dates.at(-1)!) >= 90
}
