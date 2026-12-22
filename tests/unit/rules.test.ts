import { describe, expect, it } from 'vitest'
import { addDays, monthEnd, nextMonday, prevMonth, weekStart } from '../../src/lib/dates'
import { parseNum } from '../../src/lib/format'
import { badges, comebacks, recap, reviewDue, votesOf, yearPath, type YearData } from '../../src/lib/rewards'
import * as R from '../../src/lib/rules'
import type { Checkin, LagEntry, Lead, LifetimeGoal, Result, Wig } from '../../src/lib/types'

const lead = (o: Partial<Lead> = {}): Lead => ({ id: 'l', owner_id: 'me', wig_id: 'w', assignee: 'me', everyone: false, kind: 'step', anchor: 'lunch', action: 'x', floor: '', part: 'morning', remind_at: '08:00', days: [0, 1, 2, 3, 4, 5, 6], increment: null, floor_increment: null, status: 'active', pauses: [], start_date: '2027-01-01', grown_at: null, grow_asked_at: null, ...o })
const wig = (o: Partial<Wig> = {}): Wig => ({ id: 'w', owner_id: 'me', area_id: 'a', lifetime_goal_id: null, partner_goal_id: null, title: 'Fund', from_value: 400, to_value: 3000, unit: '€', lag_type: 'sum', start_date: '2027-01-01', deadline: '2027-12-31', obstacle: '', if_then: '', archived: false, ...o })
const entry = (date: string, value: number): LagEntry => ({ id: date, wig_id: 'w', user_id: 'me', date, value, note: '', checkin_id: null })
/** 'd' done, 'f' floor, 's' rest, '.' missed, starting the day after the step started */
const logFrom = (start: string, s: string) => {
  const m: R.Log = new Map()
  ;[...s].forEach((c, i) => { const r = { d: 'full', f: 'floor', s: 'skipped' }[c] as Result | undefined; if (r) m.set(addDays(start, i), r) })
  return m
}

describe('dates', () => {
  it('crosses months, years and daylight saving', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01')
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29')
    expect(monthEnd('2028-02')).toBe('2028-02-29')
    expect(monthEnd('2027-12')).toBe('2027-12-31')
    expect(prevMonth('2027-01')).toBe('2026-12')
    expect(nextMonday('2026-12-28')).toBe('2027-01-04') // from a Monday, the next one
    expect(nextMonday('2026-12-27')).toBe('2026-12-28')
    expect(weekStart('2026-12-27')).toBe('2026-12-21')
  })
})

describe('misses', () => {
  const run = (s: string, o = {}) => R.missRun(lead(o), logFrom('2027-01-02', s), addDays('2027-01-02', s.length))
  it('counts misses in a row up to yesterday', () => {
    expect(run('ddd')).toBe(0)
    expect(run('dd.')).toBe(1)
    expect(run('d..')).toBe(2)
    expect(run('d.f')).toBe(0)
  })
  it('never counts the first day, rest days, pauses or days off', () => {
    expect(run('')).toBe(0)
    expect(run('ds')).toBe(0)
    expect(run('d.s')).toBe(1)
    expect(run('d..', { pauses: [{ from: '2027-01-03', to: '2027-01-04' }] })).toBe(0)
    expect(run('d..', { days: [6] })).toBe(0)
  })
})

describe('consistency', () => {
  it('counts floors, leaves out rest days and an open today', () => {
    expect(R.last30(lead(), logFrom('2027-01-02', 'df.sd'), '2027-01-07')).toEqual({ done: 3, total: 4 })
  })
  it('counts today once it is done', () => {
    expect(R.last30(lead(), logFrom('2027-01-02', 'dd'), '2027-01-03')).toEqual({ done: 2, total: 2 })
  })
  it('allows one planned rest day a week', () => {
    expect(R.restLeft(new Map([['2027-01-05', 'skipped']]), '2027-01-08')).toBe(0)
    expect(R.restLeft(new Map([['2027-01-03', 'skipped']]), '2027-01-08')).toBe(1)
  })
})

describe('goals', () => {
  it('adds up or takes the latest value', () => {
    expect(R.currentValue(wig(), [entry('2027-01-02', 5), entry('2027-01-03', -2)])).toBe(403)
    expect(R.currentValue(wig({ lag_type: 'latest' }), [entry('2027-02-03', 900), entry('2027-01-03', 700)])).toBe(900)
  })
  it('labels pace, also for goals that go down', () => {
    const half = '2027-07-02'
    expect(R.pace(wig(), 1800, half).label).toBe('Ahead of pace')
    expect(R.pace(wig(), 1650, half).label).toBe('On pace')
    expect(R.pace(wig(), 1050, half).label).toBe('13 weeks behind pace')
    expect(R.pace(wig(), 400, '2027-01-05').label).toBe('Just starting')
    expect(R.pace(wig(), 3000, half).label).toBe('Reached')
    expect(R.pace(wig({ from_value: 80, to_value: 74 }), 76, half).label).toBe('Ahead of pace')
  })
  it('makes friendly milestones', () => {
    expect(R.milestones(wig())).toEqual([500, 1000, 1500, 2000, 2500, 3000])
    expect(R.milestones(wig({ from_value: 0, to_value: 12 }))).toEqual([2, 4, 6, 8, 10, 12])
    expect(R.milestones(wig({ from_value: 80, to_value: 74 }))).toEqual([79, 78, 77, 76, 75, 74])
    expect(R.milestones(wig({ from_value: 2.5, to_value: 5 }))).toEqual([3, 3.5, 4, 4.5, 5])
    expect(R.milestones(wig({ from_value: 0, to_value: 1 }))).toEqual([0.2, 0.4, 0.6, 0.8, 1])
  })
  it('keeps a milestone once reached', () => {
    expect(R.milestoneDates(wig(), [entry('2027-01-05', 700), entry('2027-01-09', -300)])).toEqual([{ value: 500, date: '2027-01-05' }, { value: 1000, date: '2027-01-05' }])
  })
})

describe('alignment (example in 6.8)', () => {
  it('averages goals and counts a goal with no step as 0', () => {
    const goals = ['a', 'b', 'c'].map((id) => ({ id, status: id === 'c' ? 'resting' : 'active' }) as LifetimeGoal)
    const steps = (id: string) => (id === 'a' ? [{ lead: lead(), log: logFrom('2027-01-02', 'ddd.') }] : [])
    const r = R.alignment(goals, steps, '2027-01-06')
    expect(r.value).toBe(38)
    expect(r.rows.map((x) => x.hasStep)).toEqual([true, false])
    expect(R.alignment([], steps, '2027-01-06').value).toBeNull()
  })
})

describe('growing', () => {
  it('is offered once after four good weeks', () => {
    const log = logFrom('2027-01-02', 'ddddddd.ddddddddsddddddddddd')
    expect(R.readyToGrow(lead(), log, '2027-01-30')).toBe(true)
    expect(R.readyToGrow(lead({ grow_asked_at: '2027-01-29' }), log, '2027-01-30')).toBe(false)
    expect(R.readyToGrow(lead(), log, '2027-01-20')).toBe(false)
  })
})

describe('rewards', () => {
  const data = (s: string, today: string, start = '2027-01-01', o: Partial<YearData> = {}): YearData => {
    const l = lead({ start_date: start }), log = logFrom(addDays(start, 1), s)
    const checkins: Checkin[] = [...log].map(([date, result]) => ({ id: date, lead_id: 'l', user_id: 'me', date, result, done_at: date + 'T10:00:00Z' }))
    return { year: 2027, today, steps: [{ lead: l, log, area: 'Money' }], wigs: [], checkins, committedAt: null, journeyDone: null, ...o }
  }
  it('counts comebacks', () => {
    expect(comebacks(data('d.d..fd', '2027-01-20').steps[0], '2027-01-20')).toEqual(['2027-01-04', '2027-01-07'])
  })
  it('counts December votes toward the year they were planned for', () => {
    expect(votesOf(data('dddddd', '2027-01-10', '2026-12-28')).length).toBe(6)
  })
  it('grows the path only with votes', () => {
    const a = yearPath(data('dd.d', '2027-01-06')), b = yearPath(data('dd.dd', '2027-01-06'))
    expect(a.votes).toBe(3)
    expect(b.grown).toBeGreaterThan(a.grown)
    expect(b.grown).toBeLessThan(1)
  })
  it('leads a lower month with what did happen', () => {
    const r = recap(data('d'.repeat(30) + 'd...d', '2027-03-02'), '2027-02')!
    expect(r.title).toBe('February: 2 votes in a hard month')
    expect(r.lead).toBe('You still showed up 2 times, and came back after a miss 1 time.')
    expect(recap(data('dddd', '2027-02-02'), '2027-01')!.title).toBe('January: your first 4 votes')
  })
  it('earns badges with their date', () => {
    const b = Object.fromEntries(badges(data('d.' + 'f'.repeat(10), '2027-01-20')).map((x) => [x.id, x]))
    expect(b.first.earned).toBe('2027-01-02')
    expect(b.small10.earned).toBe('2027-01-13')
    expect(b.back5.progress).toEqual({ n: 1, of: 5 })
    expect(b.twice.earned).toBeNull()
  })
  it('asks for the weekly review on the day and the day after', () => {
    expect(reviewDue('2027-01-03', 0, [])).toBe(true)
    expect(reviewDue('2027-01-04', 0, [])).toBe(true)
    expect(reviewDue('2027-01-05', 0, [])).toBe(false)
    expect(reviewDue('2027-01-04', 0, ['2027-01-03'])).toBe(false)
  })
})

it('reads numbers the way people type them', () => {
  expect(['3000', '3,000', '3 000', '1,5', '1.500,50', '2.5', '-5'].map(parseNum)).toEqual([3000, 3000, 3000, 1.5, 1500.5, 2.5, -5])
  expect(['', 'abc'].map(parseNum)).toEqual([null, null])
})
