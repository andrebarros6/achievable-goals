// Sample data for the demo, so every screen can be seen without waiting three months.
import { addDays, dow, eachDay, toDay, yearOf } from '../lib/dates'
import type { Day, Lead, Result, Tables, TableName } from '../lib/types'

export const DEMO_ME = '00000000-0000-4000-8000-000000000001'
const HER = '00000000-0000-4000-8000-000000000002'

export function sample(name = 'Sam', partner = 'Alex'): { [T in TableName]?: Record<string, Tables[T]> } {
  const today = toDay(new Date()), start = addDays(today, -96), year = yearOf(today), end = addDays(today, 200)
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const out: { [T in TableName]?: Record<string, Tables[T]> } = {}
  const add = <T extends TableName>(t: T, ...rows: Tables[T][]) => { const m = (out[t] ??= {} as never) as Record<string, Tables[T]>; for (const r of rows) m[(r as { id: string }).id] = r }
  add('profiles', { id: DEMO_ME, name }, { id: HER, name: partner })
  add('settings', { id: DEMO_ME, timezone: 'UTC', couple_mode: true, review_day: 0, journey_emails: true, reminder_emails: true, emails_paused_until: null })
  add('couples', { id: 'couple', member_a: DEMO_ME, member_b: HER, shared_vision: 'Calm about money, and real time for each other.' })
  const done: Record<string, Day> = {}
  for (let i = 1; i <= 7; i++) done[i] = addDays(start, i - 8)
  add('journeys', { id: DEMO_ME, pace: 'deep', days_done: done, parked: [], reflect_anchor: 'my morning coffee', reflect_time: '08:00', commitment: 'This year I will show up a little, most days.', because: 'I want us to say yes to the things we love without worrying.', committed_at: addDays(start, -1), started_on: addDays(start, -8) })
  add('life_designs', { id: DEMO_ME, method: 'eighty', answers: { 'eighty.0': 'That we were always there for each other, and that I never stopped learning.', 'eighty.1': 'Not building something of my own.' } })
  const goal = (id: string, text: string, area_keys: string[], position: number, owner_id = DEMO_ME, ours = false): Tables['lifetime_goals'] => ({ id, owner_id, text, area_keys, position, status: 'active', shown_to_partner: true, ours })
  add('lifetime_goals', goal('g1', 'A calm, secure family home', ['Money', 'Relationships'], 0, DEMO_ME, true), goal('g2', 'Strong and active into my 80s', ['Health'], 1), goal('g3', 'A small business of my own', ['Work', 'Growth'], 2), goal('g4', 'See the world', ['Fun'], 3), goal('g5', 'Live near the sea', ['Fun', 'Money'], 0, HER))
  add('plans', { id: 'plan', owner_id: DEMO_ME, year, vision: 'Calm about money, strong in my body, more present at home.', why: 'So we can say yes to the things we love.' })
  const A: [string, string, 'private' | 'cheer' | 'ours', string, number, number, boolean?][] = [
    ['Money', 'We are a couple who is calm about money', 'ours', DEMO_ME, 4, 6], ['Health', 'I am someone who moves every day', 'cheer', DEMO_ME, 4, 6], ['Relationships', 'We make time for us', 'ours', DEMO_ME, 6, 8],
    ['Work', 'I am someone who finishes what I start', 'private', DEMO_ME, 6, 6], ['Growth', 'I am a reader', 'private', DEMO_ME, 5, 6], ['Fun', '', 'private', DEMO_ME, 6, 5, false]]
  A.forEach(([n, identity, sharing, owner_id, was, now, active = true], position) => {
    add('areas', { id: n, owner_id, year, name: n, identity, sharing, active, position })
    add('ratings', { id: n + 'a', owner_id: DEMO_ME, area_id: n, rating: was, date: start }, { id: n + 'b', owner_id: DEMO_ME, area_id: n, rating: now, date: addDays(today, -5) })
  })
  add('areas', { id: 'HerHealth', owner_id: HER, year, name: 'Swimming', identity: 'I am a swimmer', sharing: 'cheer', active: true, position: 9 })
  const wig = (id: string, title: string, from_value: number, to_value: number, unit: string, lag_type: 'sum' | 'latest', g: string | null, owner_id = DEMO_ME, obstacle = '', if_then = '') =>
    add('wigs', { id: 'w' + id, owner_id, area_id: id, lifetime_goal_id: g, partner_goal_id: null, title, from_value, to_value, unit, lag_type, start_date: start, deadline: end, obstacle, if_then, archived: false })
  wig('Money', 'Emergency fund', 400, 3000, '€', 'sum', 'g1', DEMO_ME, 'a big unexpected expense hits', 'we still move 1 € and move the date, not the habit')
  wig('Health', 'Run without stopping', 1, 5, 'km', 'latest', 'g2')
  wig('Relationships', 'Date nights', 0, 40, 'evenings', 'sum', 'g1')
  wig('Work', 'Side project milestones', 0, 6, 'milestones', 'sum', 'g3')
  wig('Growth', 'Books read', 0, 12, 'books', 'sum', 'g3')
  wig('HerHealth', 'Swim without stopping', 200, 1000, 'm', 'latest', null, HER)
  const step = (id: string, area: string, anchor: string, action: string, floor: string, remind_at: string, part: Lead['part'], rate: number, who: 'me' | 'her' | 'both' = 'me', inc: number | null = null, finc: number | null = null, days = [0, 1, 2, 3, 4, 5, 6]) => {
    const lead: Lead = { id, owner_id: area === 'HerHealth' ? HER : DEMO_ME, wig_id: 'w' + area, assignee: who === 'both' ? null : who === 'me' ? DEMO_ME : HER, everyone: who === 'both', kind: 'step', anchor, action, floor, part, remind_at, days, increment: inc, floor_increment: finc, status: 'active', pauses: [], start_date: start, grown_at: null, grow_asked_at: addDays(start, 1) }
    add('leads', lead)
    for (const u of who === 'both' ? [DEMO_ME, HER] : [who === 'me' ? DEMO_ME : HER]) for (const d of eachDay(addDays(start, 1), u === HER ? today : addDays(today, -1))) {
      if (!days.includes(dow(d))) continue
      const x = rnd(), warm = Math.min(1, (Date.parse(d) - Date.parse(start)) / 8e9)
      const r: Result | null = d === addDays(today, -1) && id === 'shoes' ? null : x < rate * (0.8 + 0.2 * warm) ? (rnd() < 0.18 ? 'floor' : 'full') : dow(d) === 0 && rnd() < 0.5 ? 'skipped' : null
      if (!r) continue
      const cid = `${id}:${u}:${d}`
      add('checkins', { id: cid, lead_id: id, user_id: u, date: d, result: r, done_at: d + 'T12:00:00Z' })
      const v = r === 'full' ? inc : r === 'floor' ? finc : null
      if (v) add('lag_entries', { id: 'c:' + cid, wig_id: 'w' + area, user_id: u, date: d, value: v, note: '', checkin_id: cid })
    }
  }
  step('water', 'Health', 'waking up', 'drink a glass of water', 'a few sips', '07:30', 'morning', 0.92)
  step('shoes', 'Health', 'my morning coffee', 'put on running shoes and go outside', 'put the shoes on', '08:00', 'morning', 0.8)
  step('work', 'Work', 'breakfast', 'work 25 minutes on the side project', 'open the project file', '08:30', 'morning', 0.7, 'me', null, null, [1, 2, 3, 4, 5])
  step('save', 'Money', 'lunch', 'move 5 € to savings', 'move 1 €', '13:00', 'afternoon', 0.88, 'me', 5, 1)
  step('spend', 'Money', 'dinner', "log today's spending", 'log the biggest purchase', '20:30', 'evening', 0.8, 'her')
  step('talk', 'Relationships', 'dinner', 'spend 10 phone-free minutes together', 'ask one question, no phones', '20:30', 'evening', 0.85, 'both')
  step('read', 'Growth', 'getting into bed', 'read 10 pages', 'read one sentence', '22:30', 'evening', 0.82)
  step('swim', 'HerHealth', 'work', 'swim 20 minutes', 'pack the swimming bag', '18:00', 'evening', 0.7, 'her', null, null, [1, 2, 3, 4, 5, 6, 0])
  const log = (area: string, user_id: string, ...e: [number, number, string?][]) => e.forEach(([ago, value, note = ''], i) => add('lag_entries', { id: `${area}${user_id.slice(-1)}${i}`, wig_id: 'w' + area, user_id, date: addDays(today, -ago), value, note, checkin_id: null }))
  log('Money', HER, [80, 150], [50, 150], [21, 100, 'Sold the old bike'])
  log('Health', DEMO_ME, [70, 1.5], [40, 2.2], [9, 2.8])
  log('HerHealth', HER, [60, 300], [12, 450])
  log('Relationships', DEMO_ME, ...[88, 80, 73, 66, 59, 45, 38, 31, 24, 10, 3].map((d) => [d, 1] as [number, number]))
  log('Work', DEMO_ME, [60, 1, 'First sketch'], [20, 1, 'It runs'])
  log('Growth', DEMO_ME, [70, 1], [41, 1], [12, 1])
  add('cheers', { id: 'x', checkin_id: `water:${DEMO_ME}:${addDays(today, -1)}`, from_user: HER })
  return out
}
