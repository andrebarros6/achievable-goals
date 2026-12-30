// Who is signed in, and what the person chose before they had an account.
import { useEffect, useState } from 'react'
import { DEMO, supabase } from './supabase'
import { close, open, sync } from './store'
import { DEMO_ME } from './demo'

export interface Preview { pace: 'deep' | 'small'; couple: boolean; anchor: string; time: string; emails: boolean; name: string }
const read = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
export const keep = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)) } catch { /* blocked */ } }
export const preview = () => ({ pace: 'deep', couple: false, anchor: 'my morning coffee', time: '08:00', emails: true, name: '', ...read<Partial<Preview>>('preview') }) as Preview
export const setPreview = (p: Partial<Preview>) => keep('preview', { ...preview(), ...p })
export const invite = () => read<string>('invite')

/** undefined while loading, null when signed out */
export function useSession() {
  const [user, setUser] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (!supabase) { void open(DEMO_ME).then(() => setUser(DEMO_ME)); return }
    const enter = async (id: string) => {
      keep('last-user', id)
      const opening = open(id)
      // Data already on this device shows at once; a first visit waits for the server.
      await Promise.race([opening, new Promise((r) => setTimeout(r, 300))])
      setUser(id)
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Supabase asks not to call it from inside this callback, so step out of it first.
      setTimeout(() => {
        if (session) void enter(session.user.id)
        else if (event === 'SIGNED_OUT') { keep('last-user', null); void close().then(() => setUser(null)) }
        else if (event === 'INITIAL_SESSION') {
          const last = read<string>('last-user')
          if (last && !navigator.onLine) void enter(last)
          else setUser(null)
        }
      })
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return user
}
export async function signOut() {
  if (DEMO) { await close(); location.assign('/'); return }
  await sync(false)
  await supabase!.auth.signOut({ scope: 'local' })
}
