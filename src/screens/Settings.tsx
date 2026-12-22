import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { APP_NAME } from '../brand'
import { addDays } from '../lib/dates'
import { patch, close, getState, replaceAll, sync } from '../data/store'
import { DEMO, EMBEDDED, supabase } from '../data/supabase'
import { sample } from '../data/demo'
import { useModel } from '../data/model'
import { signOut } from '../data/session'
import { Field, Page, Seg, SyncNote, toast } from '../ui/kit'
import { InviteCard } from './Us'

function Confirm({ ask, text, yes, run }: { ask: string; text: string; yes: string; run: () => Promise<void> }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  if (!open) return <button className="link danger" onClick={() => setOpen(true)}>{ask}</button>
  return <div className="card sand" role="group" aria-label={ask}><p className="s14">{text}</p><div className="row"><button className="btn alt" onClick={() => setOpen(false)}>Cancel</button><button className="btn" disabled={busy} onClick={() => { setBusy(true); void run().finally(() => { setBusy(false); setOpen(false) }) }}>{yes}</button></div></div>
}

export function Settings() {
  const m = useModel(), nav = useNavigate(), s = m.settings
  if (!s) return <Page title="Settings" nav><h1>Settings</h1><SyncNote /></Page>
  const set = (p: Partial<typeof s>) => patch('settings', m.me, p)
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getState().rows, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `my-year-${m.today}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const rpc = async (fn: 'leave_couple' | 'delete_my_account') => {
    const { error } = await supabase!.rpc(fn)
    if (error) { toast('That didn’t work. Please check your connection and try again.'); return false }
    return true
  }
  return (
    <Page title="Settings" nav>
      <h1>Settings</h1><SyncNote />
      <div className="card"><Field label="Your name" value={m.myName === 'Me' ? '' : m.myName} set={(name) => patch('profiles', m.me, { name })} maxLength={80} hint={m.coupleMode ? 'Your partner sees this.' : undefined} />
        <div className="stack tight"><span className="label">Weekly check-in on</span><Seg label="Weekly check-in day" value={String(s.review_day) as '0' | '1'} set={(v) => set({ review_day: Number(v) as 0 | 1 })} options={[['0', 'Sunday'], ['1', 'Monday']]} /></div></div>
      <div className="card"><h2>Emails</h2>
        <label className="check"><span className="grow">Journey emails, one a day until Day 7</span><input type="checkbox" checked={s.journey_emails} onChange={(e) => set({ journey_emails: e.target.checked })} /></label>
        {m.journey && !m.journey.committed_at && s.journey_emails && <Field label="Journey email at" type="time" value={m.journey.reflect_time.slice(0, 5)} set={(t) => t && patch('journeys', m.me, { reflect_time: t })} />}
        <label className="check"><span className="grow">Reminders after a missed day, and the weekly check-in</span><input type="checkbox" checked={s.reminder_emails} onChange={(e) => set({ reminder_emails: e.target.checked })} /></label>
        <p className="s13 quiet">A reminder comes only on the day after a miss, around the time of the step. Never more than one a day.</p>
        {s.emails_paused_until && s.emails_paused_until > m.today ? <div className="row s14"><span className="grow">Paused until {s.emails_paused_until}.</span><button className="link" onClick={() => set({ emails_paused_until: null })}>Turn back on</button></div> : <button className="link" onClick={() => set({ emails_paused_until: addDays(m.today, 3) })}>Pause for 3 days</button>}
        {s.timezone !== tz && <div className="row s14"><span className="grow">Times are in {s.timezone}.</span><button className="link" onClick={() => set({ timezone: tz })}>Use {tz}</button></div>}
      </div>
      {m.partnerId ? <div className="card"><h2>You and {m.partnerName}</h2><p className="s14 soft">You're linked. Choose what to show in each area.</p>
        {!DEMO && <Confirm ask="Unlink from my partner" yes="Unlink" text={`You'll each keep your own copy of the areas you share, with the full history. ${m.partnerName} will no longer see anything of yours, and you won't see theirs.`} run={async () => { await sync(); if (await rpc('leave_couple')) { await sync(); toast('You’re no longer linked.') } }} />}</div> : <InviteCard m={m} />}
      <div className="card"><h2>Your plan</h2><Link className="link" to="/journey">Re-read or change my design</Link><Link className="link" to="/areas">Areas</Link></div>
      <div className="card"><h2>Your data</h2>{!EMBEDDED && <button className="link" onClick={download}>Download everything I wrote</button>}<Link className="link" to="/privacy">Privacy</Link>
        {DEMO ? <><button className="link" onClick={() => void replaceAll(sample()).then(() => { toast('Sample data loaded.'); nav('/progress') })}>Fill the demo with sample data</button><button className="link danger" onClick={() => void close().then(() => { try { localStorage.clear() } catch { /* blocked */ } setTimeout(() => location.reload()) })}>Clear the demo</button></>
          : <><button className="link" onClick={() => { if (getState().waiting && !navigator.onLine) return toast('Some changes haven’t been saved online yet. Please connect first.'); void signOut() }}>Sign out</button>
            <Confirm ask="Delete my account" yes="Delete for good" text="This removes your account and everything you wrote, for good. If you share areas with a partner, they keep their own copy. You may want to download your data first." run={async () => { if (await rpc('delete_my_account')) await supabase!.auth.signOut({ scope: 'local' }) }} /></>}</div>
      <p className="s12 quiet center">{APP_NAME}{DEMO && ' · demo, saved on this device only'}</p>
    </Page>
  )
}
