import { beforeAll, expect, it } from 'vitest'
import { admin, anon, newUser, ok } from './helpers'

type U = Awaited<ReturnType<typeof newUser>>
let u: U
const lead = crypto.randomUUID()
const at = async (iso: string) => ((await ok(admin.rpc('claim_emails', { at: iso, max_rows: 1000 }))).data as any[]).filter((r) => r.user_id === u.id)
const check = (date: string, result = 'full') => ok(u.db.from('checkins').insert({ id: `${lead}:${u.id}:${date}`, lead_id: lead, user_id: u.id, date, result }))

beforeAll(async () => {
  u = await newUser('Rui')
  await ok(u.db.from('settings').update({ timezone: 'Europe/Lisbon', review_day: 0 }).eq('id', u.id))
  await ok(u.db.from('journeys').insert({ id: u.id, started_on: '2027-06-01', reflect_time: '08:00', days_done: { 1: '2027-06-01' } }))
  const a = crypto.randomUUID(), w = crypto.randomUUID()
  await ok(u.db.from('areas').insert({ id: a, owner_id: u.id, year: 2027, name: 'Health' }))
  await ok(u.db.from('wigs').insert({ id: w, owner_id: u.id, area_id: a, title: 'Run', to_value: 5, start_date: '2027-06-01', deadline: '2027-12-31' }))
  await ok(u.db.from('leads').insert({ id: lead, owner_id: u.id, wig_id: w, assignee: u.id, action: 'shoes on', remind_at: '13:00', start_date: '2027-06-01' }))
})

it('sends the journey email at the local time, once', async () => {
  expect(await at('2027-06-02T06:30:00Z')).toEqual([]) // 07:30 in Lisbon
  const [mail] = await at('2027-06-02T07:05:00Z')
  expect(mail).toMatchObject({ kind: 'journey', data: { stage: 2, floor: false } })
  expect(await at('2027-06-02T07:20:00Z')).toEqual([])
  expect((await at('2027-06-03T07:05:00Z'))[0].data.floor).toBe(true)
  expect((await at('2027-06-20T07:05:00Z')).filter((m) => m.kind === 'journey')).toEqual([]) // quiet after two weeks
})

it('reminds after one miss and after two, then goes quiet', async () => {
  await check('2027-07-05')
  expect(await at('2027-07-06T12:05:00Z')).toEqual([])
  expect((await at('2027-07-07T12:05:00Z'))[0]).toMatchObject({ kind: 'missed', data: { steps: [{ run: 1, action: 'shoes on' }] } })
  expect((await at('2027-07-08T12:05:00Z'))[0].data.steps[0].run).toBe(2)
  expect(await at('2027-07-09T12:05:00Z')).toEqual([])
})

it('stays quiet when today is done, rested or paused', async () => {
  await check('2027-08-02')
  await check('2027-08-04')
  expect(await at('2027-08-04T12:05:00Z')).toEqual([])
  await check('2027-08-05', 'skipped')
  expect(await at('2027-08-06T12:05:00Z')).toEqual([])
})

it('invites to the weekly review, and stops from the email link', async () => {
  expect((await at('2027-08-08T16:05:00Z'))[0].kind).toBe('review')
  const { data } = await ok(admin.from('email_tokens').select('token').eq('user_id', u.id).single())
  expect((await anon().rpc('email_action', { link_token: 'nope', what: 'stop' })).data).toBe(false)
  expect((await anon().rpc('email_action', { link_token: data!.token, what: 'stop' })).data).toBe(true)
  expect(await at('2027-08-15T16:05:00Z')).toEqual([])
})
