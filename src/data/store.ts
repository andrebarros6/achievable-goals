// All of the user's rows live in memory and on the device. Changes show at once, wait in an outbox,
// and are sent when there is a connection. The server decides who may see and change what.
import { useSyncExternalStore } from 'react'
import type { TableName, Tables } from '../lib/types'
import * as disk from './disk'
import { supabase } from './supabase'

/** Parents before children, so rows arrive before the rows that point to them. */
export const TABLES: TableName[] = ['profiles', 'settings', 'couples', 'couple_invites', 'journeys', 'life_designs', 'lifetime_goals', 'plans',
  'areas', 'ratings', 'wigs', 'leads', 'checkins', 'lag_entries', 'cheers', 'reviews']
/** Tables where the server holds the rules and the app may only change some columns. */
const PATCH_ONLY: Partial<Record<TableName, string[]>> = { couples: ['shared_vision'] }
const KEY: Partial<Record<TableName, string>> = { couple_invites: 'code' }
const keyOf = (t: TableName) => KEY[t] ?? 'id'

type Rows = { [T in TableName]: Record<string, Tables[T]> }
type Op = { table: TableName; id: string; del?: true; n: number }
export type SyncState = 'idle' | 'syncing' | 'offline' | 'problem'
export interface State { me: string; rows: Rows; ready: boolean; sync: SyncState; waiting: number }

const empty = () => Object.fromEntries(TABLES.map((t) => [t, {}])) as unknown as Rows
let state: State = { me: '', rows: empty(), ready: false, sync: 'idle', waiting: 0 }
let outbox = new Map<string, Op>()
let counter = 0
const listeners = new Set<() => void>()
const set = (p: Partial<State>) => { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export const getState = () => state
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useStore = () => useSyncExternalStore(subscribe, getState)

let saveTimer: ReturnType<typeof setTimeout> | undefined
const writeDisk = async () => {
  clearTimeout(saveTimer)
  saveTimer = undefined
  const { me } = state
  if (!me) return
  const last = counter
  await disk.save('data:' + me, { rows: state.rows, outbox: [...outbox.values()] })
  if (state.me !== me) return
  for (const [k, c] of fresh) if (c.n <= last) fresh.delete(k)
  writeFresh()
}
// IndexedDB is not finished when someone ticks a step and closes the app at once, so the newest changes
// are also written straight to localStorage until they are safely on disk.
type Change = Op & { row?: unknown }
const fresh = new Map<string, Change>()
const freshKey = () => 'fresh:' + state.me
const writeFresh = () => {
  try { if (fresh.size) localStorage.setItem(freshKey(), JSON.stringify([...fresh.values()])); else localStorage.removeItem(freshKey()) } catch { /* blocked or full */ }
}
const readFresh = (): Change[] => { try { return JSON.parse(localStorage.getItem(freshKey()) ?? '[]') } catch { return [] } }
const persist = () => { saveTimer ??= setTimeout(writeDisk, 150) }

export function put<T extends TableName>(table: T, ...rows: Tables[T][]) {
  if (!rows.length) return
  const next = { ...state.rows[table] } as Record<string, Tables[T]>
  for (const r of rows) {
    const id = (r as unknown as Record<string, string>)[keyOf(table)]
    next[id] = r
    queue({ table, id, n: ++counter }, r)
  }
  set({ rows: { ...state.rows, [table]: next }, waiting: outbox.size })
  writeFresh()
  persist()
  schedule()
}
export function patch<T extends TableName>(table: T, id: string, p: Partial<Tables[T]>) {
  const row = state.rows[table][id]
  if (row) put(table, { ...row, ...p } as Tables[T])
}
export function del(table: TableName, ...ids: string[]) {
  const next = { ...state.rows[table] } as Record<string, unknown>
  for (const id of ids) if (next[id]) { delete next[id]; queue({ table, id, del: true, n: ++counter }) }
  set({ rows: { ...state.rows, [table]: next } as Rows, waiting: outbox.size })
  writeFresh()
  persist()
  schedule()
}
const queue = (op: Op, row?: unknown) => {
  const k = op.table + '/' + op.id
  fresh.set(k, { ...op, row })
  if (supabase) outbox.set(k, op)
}

// Sync
let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | null = null
const schedule = (wait = 400) => {
  if (!supabase || !state.me) return
  clearTimeout(timer)
  timer = setTimeout(() => void sync(false), wait)
}
/** A connection problem is worth retrying. A refusal by the server is not. */
const isRefusal = (status: number) => status >= 400 && status < 500 && ![401, 408, 429].includes(status)

async function push(): Promise<boolean> {
  let refused = false
  const send = async (ops: Op[], f: () => PromiseLike<{ error: { message: string } | null; status: number }>): Promise<void> => {
    const { error, status } = await f()
    if (error && !isRefusal(status)) throw new Error(error.message || 'offline')
    if (error && ops.length > 1) return Promise.reject(new Retry())
    if (error) { refused = true; console.warn('Change refused', ops[0].table, error.message) }
    for (const op of ops) { const k = op.table + '/' + op.id; if (outbox.get(k)?.n === op.n) outbox.delete(k) }
  }
  const all = [...outbox.values()]
  for (const table of TABLES) {
    const ops = all.filter((o) => o.table === table && !o.del && state.rows[table][o.id])
    if (!ops.length) continue
    const row = (o: Op) => state.rows[table][o.id]
    const cols = PATCH_ONLY[table]
    const upsert = (some: Op[]) => supabase!.from(table).upsert(some.map(row) as never[], { defaultToNull: false })
    if (cols) {
      for (const o of ops) await send([o], () => supabase!.from(table).update(Object.fromEntries(cols.map((c) => [c, (row(o) as unknown as Record<string, unknown>)[c]])) as never).eq('id', o.id))
      continue
    }
    // A partner's shared rows can be changed but not created, so they need an update instead of an upsert.
    const theirs = ops.filter((o) => { const owner = (row(o) as { owner_id?: string }).owner_id; return !!owner && owner !== state.me })
    for (const o of theirs) await send([o], () => supabase!.from(table).update(row(o) as never).eq('id', o.id))
    const mine = ops.filter((o) => !theirs.includes(o))
    for (let i = 0; i < mine.length; i += 200) {
      const chunk = mine.slice(i, i + 200)
      try { await send(chunk, () => upsert(chunk)) } catch (e) {
        if (!(e instanceof Retry)) throw e
        // One bad row must not hold back the rest.
        for (const o of chunk) await send([o], () => upsert([o]))
      }
    }
  }
  for (const table of [...TABLES].reverse()) {
    for (const o of all.filter((x) => x.table === table && x.del)) await send([o], () => supabase!.from(table).delete().eq(keyOf(table), o.id))
  }
  return refused
}
class Retry extends Error {}

const PAGE = 1000
async function pullTable(table: TableName) {
  const rows: Record<string, unknown>[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase!.from(table).select('*').order(keyOf(table)).range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}
async function pull(me: string) {
  const got = await Promise.all(TABLES.map(pullTable))
  if (state.me !== me) return
  const rows = empty()
  TABLES.forEach((t, i) => {
    const out = rows[t] as Record<string, unknown>
    for (const r of got[i]) out[r[keyOf(t)] as string] = r
  })
  // Changes made while the request was under way still win.
  for (const o of outbox.values()) {
    const out = rows[o.table] as Record<string, unknown>
    if (o.del) delete out[o.id]
    else if (state.rows[o.table][o.id]) out[o.id] = state.rows[o.table][o.id]
  }
  set({ rows })
}

/** Sends what is waiting. With "fetch" it also gets what changed elsewhere. */
export function sync(fetch = true): Promise<void> {
  if (!supabase || !state.me) return Promise.resolve()
  if (running) return running.then(() => ((fetch || outbox.size) && state.sync !== 'offline' ? sync(fetch) : undefined))
  const me = state.me
  const wasOffline = state.sync === 'offline'
  running = (async () => {
    set({ sync: 'syncing' })
    try {
      const refused = await push()
      if (state.me !== me) return
      // Until the first full load works, every attempt tries it again.
      if (fetch || refused || !state.ready || wasOffline) await pull(me)
      set({ sync: refused ? 'problem' : 'idle', ready: true })
    } catch {
      set({ sync: 'offline' })
      schedule(20_000)
    } finally {
      set({ waiting: outbox.size })
      await writeDisk()
      running = null
    }
  })()
  return running
}

/** Opens a person's data: first from this device, then from the server. */
export async function open(me: string, seed?: () => Partial<Rows>) {
  if (state.me === me) return
  outbox = new Map()
  fresh.clear()
  set({ me, rows: empty(), ready: false, sync: 'idle' })
  const kept = await disk.load<{ rows: Rows; outbox: Op[] }>('data:' + me)
  if (state.me !== me) return
  if (kept) {
    for (const o of kept.outbox) { outbox.set(o.table + '/' + o.id, o); counter = Math.max(counter, o.n) }
    set({ rows: { ...empty(), ...kept.rows }, ready: true, waiting: outbox.size })
  } else if (seed) set({ rows: { ...empty(), ...seed() }, ready: true })
  const late = readFresh()
  if (late.length) {
    const rows = { ...state.rows } as Record<string, Record<string, unknown>>
    for (const { row, ...op } of late) {
      rows[op.table] = { ...rows[op.table] }
      if (op.del) delete rows[op.table][op.id]
      else rows[op.table][op.id] = row
      queue({ ...op, n: ++counter }, row)
    }
    set({ rows: rows as unknown as Rows, waiting: outbox.size })
    persist()
  }
  if (supabase) await sync()
  else set({ ready: true })
}
/** Signs out on this device and removes the local copy. */
export async function close() {
  const me = state.me
  clearTimeout(timer)
  clearTimeout(saveTimer)
  saveTimer = undefined
  outbox = new Map()
  fresh.clear()
  writeFresh()
  set({ me: '', rows: empty(), ready: false, sync: 'idle', waiting: 0 })
  if (me) await disk.remove('data:' + me)
}
export async function replaceAll(rows: Partial<Rows>) {
  fresh.clear()
  set({ rows: { ...empty(), ...rows } })
  await writeDisk()
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void sync())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void sync()
    else void writeDisk()
  })
  // Picks up a partner's check-ins while the app stays open.
  setInterval(() => { if (document.visibilityState === 'visible') void sync() }, 60_000)
}
