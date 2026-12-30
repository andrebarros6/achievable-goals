// Everything the user can do, in one place.
import { addDays, nextMonday } from '../lib/dates'
import type { Area, Day, Journey, Lead, Pause, Result, Wig } from '../lib/types'
import { del, getState, patch, put } from './store'

export const uid = () => crypto.randomUUID()
const me = () => getState().me

export const checkinId = (lead: string, user: string, day: Day) => `${lead}:${user}:${day}`

/** Marks a step for a day, or clears it with null. A step linked to a number moves its bar too. */
export function setCheckin(lead: Lead, day: Day, result: Result | null) {
  const id = checkinId(lead.id, me(), day)
  const entryId = 'c:' + id
  const { rows } = getState()
  if (!result) {
    if (rows.lag_entries[entryId]) del('lag_entries', entryId)
    del('checkins', id)
    return
  }
  put('checkins', { id, lead_id: lead.id, user_id: me(), date: day, result, done_at: new Date().toISOString() })
  const add = result === 'full' ? lead.increment : result === 'floor' ? lead.floor_increment : null
  const wig = lead.wig_id ? rows.wigs[lead.wig_id] : null
  if (wig && wig.lag_type === 'sum' && add) put('lag_entries', { id: entryId, wig_id: wig.id, user_id: me(), date: day, value: add, note: '', checkin_id: id })
  else if (rows.lag_entries[entryId]) del('lag_entries', entryId)
}

export const addEntry = (wig: Wig, date: Day, value: number, note: string) =>
  put('lag_entries', { id: uid(), wig_id: wig.id, user_id: me(), date, value, note, checkin_id: null })

export function toggleCheer(checkin: string) {
  const id = `${checkin}:${me()}`
  if (getState().rows.cheers[id]) del('cheers', id)
  else put('cheers', { id, checkin_id: checkin, from_user: me() })
}

export const pauseUntilMonday = (l: Lead, today: Day) => addPause(l, { from: today, to: addDays(nextMonday(today), -1) })
export const addPause = (l: Lead, p: Pause) => patch('leads', l.id, { pauses: [...l.pauses, p] })
/** Starts a paused step again today. */
export const resume = (l: Lead, today: Day) =>
  patch('leads', l.id, { pauses: l.pauses.flatMap((p) => (p.to < today ? [p] : p.from < today ? [{ from: p.from, to: addDays(today, -1) }] : [])) })

// The journey
export function startJourney(o: { pace: Journey['pace']; anchor: string; time: string; emails: boolean; couple: boolean; name: string; today: Day; timezone: string }) {
  const id = me()
  const { rows } = getState()
  const kept = rows.journeys[id]
  put('profiles', { id, name: o.name })
  put('settings', {
    ...(rows.settings[id] ?? { id, review_day: 0, reminder_emails: true, emails_paused_until: null }),
    timezone: o.timezone, couple_mode: o.couple || Object.keys(rows.couples).length > 0, journey_emails: o.emails, reminder_emails: rows.settings[id]?.reminder_emails ?? true,
  })
  put('journeys', kept ? { ...kept, pace: o.pace, reflect_anchor: o.anchor, reflect_time: o.time }
    : { id, pace: o.pace, days_done: {}, parked: [], reflect_anchor: o.anchor, reflect_time: o.time, commitment: '', because: '', committed_at: null, started_on: o.today })
  if (o.pace === 'deep') startReflecting(o.anchor, o.time, o.today)
}
export function startReflecting(anchor: string, time: string, today: Day) {
  const id = 'reflect:' + me()
  const kept = getState().rows.leads[id]
  put('leads', {
    id, owner_id: me(), wig_id: null, assignee: me(), everyone: false, kind: 'reflect', action: "open today's reflection", floor: "read yesterday's answers and add one line",
    days: [0, 1, 2, 3, 4, 5, 6], increment: null, floor_increment: null, pauses: [], grown_at: null, grow_asked_at: null,
    start_date: today, ...(kept as Partial<Lead> | undefined), anchor, remind_at: time, part: partOf(time), status: 'active',
  })
}
export const partOf = (time: string): Lead['part'] => (time < '12:00' ? 'morning' : time < '18:00' ? 'afternoon' : 'evening')

export function finishDay(day: number, today: Day) {
  const j = getState().rows.journeys[me()]
  if (!j) return
  patch('journeys', j.id, { days_done: { ...j.days_done, [day]: j.days_done[day] ?? today }, parked: j.parked.filter((d) => d !== day) })
  tickReflection(today, 'full')
}
export function sleepOn(day: number, today: Day) {
  const j = getState().rows.journeys[me()]
  if (!j) return
  if (!j.parked.includes(day)) patch('journeys', j.id, { parked: [...j.parked, day] })
  tickReflection(today, 'full')
}
export function tickReflection(today: Day, result: Result) {
  const l = getState().rows.leads['reflect:' + me()]
  if (l?.status === 'active' && getState().rows.checkins[checkinId(l.id, me(), today)]?.result !== 'full') setCheckin(l, today, result)
}
/** Day 7: switches the drafted steps on from tomorrow and retires the reflection habit. */
export function commit(today: Day) {
  const { rows } = getState()
  const j = rows.journeys[me()]
  if (!j) return
  finishDay(7, today)
  patch('journeys', j.id, { committed_at: j.committed_at ?? today })
  const drafts = Object.values(rows.leads).filter((l) => l.status === 'draft' && l.owner_id === me())
  put('leads', ...drafts.map((l) => ({ ...l, status: 'active' as const, start_date: addDays(today, 1) })))
  const reflect = rows.leads['reflect:' + me()]
  if (reflect) patch('leads', reflect.id, { status: 'archived' })
}

// Areas and ratings
export function rate(area: Area, rating: number, today: Day) {
  const id = `${area.id}:${me()}:${today}`
  put('ratings', { id, owner_id: me(), area_id: area.id, rating, date: today })
}
export function markShown(show: boolean) {
  const mine = Object.values(getState().rows.lifetime_goals).filter((g) => g.owner_id === me())
  put('lifetime_goals', ...mine.map((g) => ({ ...g, shown_to_partner: show, ours: show && g.ours })))
}
export function addArea(name: string, year: number, position: number) {
  const same = Object.values(getState().rows.areas).find((a) => a.owner_id === me() && a.year === year && a.name.toLowerCase() === name.toLowerCase())
  if (same) patch('areas', same.id, { active: true })
  else put('areas', { id: uid(), owner_id: me(), year, name, identity: '', sharing: 'private', active: true, position })
}
