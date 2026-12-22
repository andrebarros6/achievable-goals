import { beforeAll, describe, expect, it } from 'vitest'
import { anon, newUser, ok } from './helpers'

type U = Awaited<ReturnType<typeof newUser>>
let ana: U, ben: U, eve: U
const id = () => crypto.randomUUID()

async function goal(u: U, name: string, sharing: string) {
  const a = id(), w = id(), l = id()
  await ok(u.db.from('areas').insert({ id: a, owner_id: u.id, year: 2027, name, sharing }))
  await ok(u.db.from('wigs').insert({ id: w, owner_id: u.id, area_id: a, title: name, to_value: 100, start_date: '2027-01-01', deadline: '2027-12-31' }))
  await ok(u.db.from('leads').insert({ id: l, owner_id: u.id, wig_id: w, assignee: sharing === 'ours' ? null : u.id, everyone: sharing === 'ours', action: 'step', start_date: '2027-01-01' }))
  return { a, w, l }
}
const checkin = (u: U, l: string, date = '2027-01-02') => ({ id: `${l}:${u.id}:${date}`, lead_id: l, user_id: u.id, date, result: 'full' })

let priv: any, cheer: any, ours: any
beforeAll(async () => {
  ;[ana, ben, eve] = await Promise.all([newUser('Ana'), newUser('Ben'), newUser('Eve')])
  const { data: code } = await ok(ana.db.rpc('create_invite'))
  expect((await anon().rpc('invite_from', { invite: code })).data).toBe('Ana')
  expect((await ana.db.rpc('accept_invite', { invite: code })).error?.message).toContain('own_invite')
  await ok(ben.db.rpc('accept_invite', { invite: code }))
  expect((await eve.db.rpc('accept_invite', { invite: code })).error?.message).toContain('invite_not_found')
  priv = await goal(ana, 'Work', 'private')
  cheer = await goal(ana, 'Health', 'cheer')
  ours = await goal(ana, 'Money', 'ours')
})

const count = async (u: U, table: string, col: string, v: string) => (await ok(u.db.from(table).select('*').eq(col, v))).data!.length

describe('what a partner sees', () => {
  it('sees nothing of a private area', async () => {
    expect(await count(ben, 'areas', 'id', priv.a)).toBe(0)
    expect(await count(ben, 'wigs', 'id', priv.w)).toBe(0)
    expect(await count(ben, 'leads', 'id', priv.l)).toBe(0)
  })
  it('sees but cannot change a cheer area', async () => {
    expect(await count(ben, 'leads', 'id', cheer.l)).toBe(1)
    await ben.db.from('wigs').update({ title: 'hacked' }).eq('id', cheer.w)
    expect((await ana.db.from('wigs').select().eq('id', cheer.w).single()).data!.title).toBe('Health')
    expect((await ben.db.from('checkins').insert(checkin(ben, cheer.l))).error).toBeTruthy()
    await ok(ana.db.from('checkins').insert(checkin(ana, cheer.l)))
    const c = checkin(ana, cheer.l).id
    await ok(ben.db.from('cheers').insert({ id: `${c}:${ben.id}`, checkin_id: c, from_user: ben.id }))
    expect(await count(ana, 'cheers', 'checkin_id', c)).toBe(1)
  })
  it('can edit a joint goal, but not take it over', async () => {
    await ok(ben.db.from('wigs').update({ title: 'Fund' }).eq('id', ours.w))
    expect((await ben.db.from('areas').update({ owner_id: ben.id }).eq('id', ours.a)).error).toBeTruthy()
    expect((await ben.db.from('areas').update({ sharing: 'private' }).eq('id', ours.a)).error).toBeTruthy()
    await ok(ben.db.from('checkins').insert(checkin(ben, ours.l)))
    await ok(ben.db.from('lag_entries').insert({ id: id(), wig_id: ours.w, user_id: ben.id, date: '2027-01-02', value: 5, checkin_id: checkin(ben, ours.l).id }))
    await ok(ana.db.from('lag_entries').insert({ id: id(), wig_id: ours.w, user_id: ana.id, date: '2027-01-02', value: 7 }))
  })
  it('cannot check in or add entries as the other person', async () => {
    expect((await ben.db.from('checkins').insert(checkin(ana, ours.l, '2027-01-05'))).error).toBeTruthy()
    expect((await ben.db.from('lag_entries').insert({ id: id(), wig_id: ours.w, user_id: ana.id, date: '2027-01-02', value: 5 })).error).toBeTruthy()
  })
  it('sees lifetime goals only once they are shown, and never settings, ratings, visions or answers', async () => {
    const g = id()
    await ok(ana.db.from('lifetime_goals').insert({ id: g, owner_id: ana.id, text: 'Sea' }))
    expect(await count(ben, 'lifetime_goals', 'id', g)).toBe(0)
    await ok(ana.db.from('lifetime_goals').update({ shown_to_partner: true }).eq('id', g))
    expect(await count(ben, 'lifetime_goals', 'id', g)).toBe(1)
    await ok(ana.db.from('ratings').insert({ id: id(), owner_id: ana.id, area_id: ours.a, rating: 4, date: '2027-01-01' }))
    await ok(ana.db.from('plans').insert({ id: id(), owner_id: ana.id, year: 2027, vision: 'secret' }))
    await ok(ana.db.from('life_designs').insert({ id: ana.id, answers: { a: 'secret' } }))
    await ok(ana.db.from('journeys').insert({ id: ana.id, because: 'secret' }))
    for (const [t, c] of [['ratings', 'owner_id'], ['plans', 'owner_id'], ['life_designs', 'id'], ['journeys', 'id'], ['settings', 'id']])
      expect(await count(ben, t, c, ana.id), t).toBe(0)
  })
})

describe('strangers', () => {
  it('see nothing, signed in or not', async () => {
    for (const t of ['areas', 'wigs', 'leads', 'checkins', 'lag_entries', 'cheers', 'lifetime_goals', 'reviews', 'couples', 'couple_invites']) {
      expect((await ok(eve.db.from(t).select('*'))).data, t).toEqual([])
      expect((await anon().from(t).select('*')).error, t).toBeTruthy()
    }
    expect((await ok(eve.db.from('profiles').select('*'))).data!.length).toBe(1)
  })
  it('cannot reach the email job or its tokens', async () => {
    for (const db of [eve.db, anon()]) {
      expect((await db.rpc('claim_emails')).error).toBeTruthy()
      expect((await db.from('email_tokens').select('*')).error).toBeTruthy()
    }
  })
  it('cannot write into someone else’s goal', async () => {
    expect((await eve.db.from('leads').insert({ id: id(), owner_id: eve.id, wig_id: ours.w, action: 'x', start_date: '2027-01-01' })).error).toBeTruthy()
    expect((await eve.db.from('wigs').insert({ id: id(), owner_id: eve.id, area_id: ours.a, title: 'x', to_value: 1, start_date: '2027-01-01', deadline: '2027-12-31' })).error).toBeTruthy()
  })
})

describe('leaving', () => {
  it('gives each partner a private copy with the same total, and hides everything else', async () => {
    await ok(ben.db.rpc('leave_couple'))
    expect(await count(ben, 'areas', 'owner_id', ana.id)).toBe(0)
    const areas = (await ok(ben.db.from('areas').select('*'))).data!
    expect(areas.map((a) => [a.name, a.sharing])).toEqual([['Money', 'private']])
    const sum = async (u: U, area: string) => {
      const w = (await ok(u.db.from('wigs').select('*').eq('area_id', area))).data![0]
      return [w.title, (await ok(u.db.from('lag_entries').select('*').eq('wig_id', w.id))).data!.reduce((s, e) => s + Number(e.value), 0)]
    }
    expect(await sum(ben, areas[0].id)).toEqual(['Fund', 12])
    expect(await sum(ana, ours.a)).toEqual(['Fund', 12])
    expect((await ok(ben.db.from('checkins').select('*').eq('user_id', ben.id))).data!.some((c) => c.lead_id !== ours.l)).toBe(true)
  })
  it('deletes an account and everything in it', async () => {
    await ok(ben.db.rpc('delete_my_account'))
    expect((await ben.db.from('areas').select('*')).data ?? []).toEqual([])
    expect(await count(ana, 'areas', 'id', ours.a)).toBe(1)
  })
})
