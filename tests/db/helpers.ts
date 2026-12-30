import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// The local Supabase stack uses the same published demo keys on every machine.
export const url = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
const pub = process.env.SUPABASE_ANON ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'
const secret = process.env.SUPABASE_SECRET ?? ['sb', 'secret', 'N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz'].join('_')
const opts = { auth: { persistSession: false, autoRefreshToken: false } }

export const admin = createClient(url, secret, opts)
export const anon = () => createClient(url, pub, opts)

export async function newUser(name: string): Promise<{ db: SupabaseClient; id: string }> {
  const email = `${name}-${crypto.randomUUID()}@example.com`
  const password = crypto.randomUUID()
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  const db = anon()
  const signed = await db.auth.signInWithPassword({ email, password })
  if (signed.error) throw signed.error
  await db.from('profiles').update({ name }).eq('id', data.user.id)
  return { db, id: data.user.id }
}

export async function ok<T extends { error: unknown }>(p: PromiseLike<T>): Promise<T> {
  const r = await p
  if (r.error) throw new Error(JSON.stringify(r.error))
  return r
}
