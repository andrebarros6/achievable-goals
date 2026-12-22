import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import * as act from '../data/actions'
import { ratingsDue, useModel, type Model } from '../data/model'
import { patch, put, sync } from '../data/store'
import { DEMO, supabase } from '../data/supabase'
import { addDays, longDate, shortDate } from '../lib/dates'
import { amount, outOf, plural, recipe, wigLine } from '../lib/format'
import { fraction, isPlanned, last30, pace } from '../lib/rules'
import { Bar } from '../ui/charts'
import { Field, I, Icon, Page, SyncNote, toast } from '../ui/kit'
import { CheerButton } from './Progress'

export function InviteCard({ m }: { m: Model }) {
  const [link, setLink] = useState(''), [busy, setBusy] = useState(false)
  if (m.partnerId) return null
  const make = async () => {
    if (DEMO) return toast('Inviting a partner needs an account. This is the demo.')
    setBusy(true)
    const { data, error } = await supabase!.rpc('create_invite')
    setBusy(false)
    if (error) return toast('We couldn’t make a link. Please check your connection and try again.')
    setLink(`${location.origin}/join/${data}`)
    void sync()
  }
  const share = async () => {
    try { if (navigator.share) return await navigator.share({ text: 'Let’s design our year together:', url: link }) } catch { return }
    try { await navigator.clipboard.writeText(link); toast('Link copied.') } catch { toast('Select the link and copy it.') }
  }
  return <div className="card"><h2>Invite your partner</h2><p className="s14 soft">They get their own private plan. You each choose what to show, area by area.</p>
    {link ? <><input readOnly aria-label="Invite link" value={link} onFocus={(e) => e.target.select()} /><button className="btn small" onClick={() => void share()}>Share the link</button><p className="s13 quiet">It works once, for 30 days.</p></> : <button className="btn small" disabled={busy} onClick={() => void make()}>{busy ? 'One moment…' : 'Make an invite link'}</button>}</div>
}

export function Us() {
  const m = useModel()
  if (!m.coupleMode) return <Navigate to="/settings" replace />
  if (!m.partnerId) return <Page title="Us" nav><h1>Us</h1><InviteCard m={m} /></Page>
  const ours = m.activeAreas.filter((a) => a.sharing === 'ours'), shown = m.activeAreas.filter((a) => a.sharing === 'cheer' && !m.isMine(a))
  const privates = m.activeAreas.filter((a) => m.isMine(a) && a.sharing === 'private')
  const feed = [...ours, ...m.activeAreas.filter((a) => a.sharing === 'cheer')].flatMap((a) => {
    const w = m.wigOf.get(a.id)
    return ((w && m.leadsOf.get(w.id)) ?? []).filter((l) => isPlanned(l, m.today)).flatMap((l) => [m.me, m.partnerId!].filter((u) => m.doesIt(l, u) && (a.sharing === 'ours' || a.owner_id === u)).map((u) => ({ a, l, u, r: m.log(l.id, u).get(m.today) })))
  }).sort((x, y) => (x.r ? 0 : 1) - (y.r ? 0 : 1))
  const win = m.reviews.find((r) => r.owner_id === m.partnerId && r.share_win && r.win && r.date >= addDays(m.today, -7))
  return (
    <Page title="Us" nav>
      <div className="row"><span className="row" style={{ gap: 0 }}><span className="av">{m.myName[0]}</span><span className="av p" style={{ marginLeft: -8 }}>{m.partnerName[0]}</span></span><div><h1>Us</h1><p className="s13 quiet">{m.myName} and {m.partnerName}</p></div></div>
      <SyncNote />
      {m.couple!.shared_vision ? <p className="soft">"{m.couple!.shared_vision}"</p> : <Field label="Our year in a sentence" rows={2} maxLength={2000} value="" set={(shared_vision) => patch('couples', m.couple!.id, { shared_vision })} placeholder="This year we want to…" />}
      {win && <div className="card mint"><span className="lbl">{m.partnerName}'s win this week</span><p>"{win.win}"</p></div>}
      <h2 className="lbl">Our goals</h2>
      {!ours.length && <div className="card"><p className="s14 soft">No joint goals yet. Open one of your areas, choose Edit area, and mark it "Ours, together".</p></div>}
      {ours.map((a) => {
        const w = m.wigOf.get(a.id)
        if (!w) return <Link key={a.id} to={`/goal/${a.id}`} className="card"><h3>{a.name}</h3><span className="s14 soft">No goal yet. Set it together.</span></Link>
        const v = m.value(w), es = m.entries(w), by = (u: string) => es.filter((e) => e.user_id === u).reduce((s, e) => s + e.value, 0), mine = by(m.me), theirs = by(m.partnerId!), f = fraction(w, v), range = w.to_value - w.from_value
        const split = w.lag_type === 'sum' && range > 0 && theirs > 0 ? Math.max(0, f - theirs / range) : undefined
        return <Link key={a.id} to={`/area/${a.id}`} className="card"><div className="row between"><h3>{w.title}</h3>{w.lag_type !== 'yesno' && <span className="s13 soft">{pace(w, v, m.today).label}</span>}</div>
          {w.lag_type === 'yesno' ? <span className="s14">{v >= 1 ? 'Reached' : wigLine(w)}</span> : <><span className="s14"><b>{outOf(v, w.to_value, w.unit)[0]}</b> of {outOf(v, w.to_value, w.unit)[1]} · {Math.round(f * 100)}%</span><Bar size="thick" value={f} tick={pace(w, v, m.today).expected} split={split} /></>}
          {w.lag_type === 'sum' && <span className="row s13"><span><span aria-hidden="true" style={{ color: 'var(--green)' }}>■</span> {m.myName} {amount(mine, w.unit)}</span><span><span aria-hidden="true" style={{ color: 'var(--amber)' }}>■</span> {m.partnerName} {amount(theirs, w.unit)}</span></span>}
          {w.lag_type === 'sum' && <><hr /><span className="s12 quiet">Started at {amount(w.from_value, w.unit)} on {shortDate(w.start_date)}. Shown side by side, never ranked.</span></>}</Link>
      })}
      {feed.length > 0 && <><h2 className="lbl">Today together</h2><div className="card">{feed.map(({ a, l, u, r }) => {
        const id = act.checkinId(l.id, u, m.today), cheered = m.cheers.some((c) => c.checkin_id === id && c.from_user !== u), did = r && r !== 'skipped'
        return <div key={id} className="row"><span className={'av' + (u === m.me ? '' : ' p')} aria-hidden="true">{m.nameOf(u)[0]}</span><div className="grow"><div className="s14">{recipe(l)}</div><div className="s12 quiet">{u === m.me ? 'You' : m.partnerName} · {a.name} · {did ? 'done' : r ? 'rest day' : 'not yet today'}{u === m.me && cheered ? ` · ${m.partnerName} cheered` : ''}</div></div>{did && u !== m.me && <CheerButton m={m} id={id} text={l.action} />}</div>
      })}<p className="s12 quiet">You can cheer each other. Reminders only ever come from the app.</p></div></>}
      {shown.map((a) => <Link key={a.id} className="link" to={`/area/${a.id}`}>See {m.partnerName}'s {a.name.toLowerCase()} goal<Icon d={I.next} size={16} /></Link>)}
      <Link to="/review" className="card sand"><h3>Weekly check-in</h3><span className="s14">Look at the shared bars, celebrate one win each, adjust one step.</span></Link>
      <p className="s13 quiet">{privates.length ? `Only you see ${privates.map((a) => a.name).join(', ')}. ` : ''}You choose per area: only me, partner can cheer, or ours.</p>
    </Page>
  )
}

export function ReviewPage() {
  const m = useModel(), nav = useNavigate()
  const id = `${m.me}:${m.today}`
  const old = m.reviews.find((r) => r.id === id)
  const [f, setF] = useState({ win: old?.win ?? '', change: old?.change ?? '', share: old?.share_win ?? false })
  const [ask] = useState(() => ratingsDue(m))
  const areas = m.myAreas.filter((a) => m.wigOf.get(a.id)), rateable = m.areas.filter((a) => m.ratings.get(a.id)?.length)
  const save = () => {
    put('reviews', { id, owner_id: m.me, date: m.today, win: f.win.trim(), change: f.change.trim(), share_win: f.share && !!m.partnerId })
    toast('Checked in. Have a good week.')
    nav('/today')
  }
  const last = m.reviews.find((r) => r.owner_id === m.me && r.id !== id)
  return (
    <Page title="Weekly check-in" back="/today">
      <span className="lbl">{longDate(m.today)}</span><h1>Weekly check-in</h1>
      {last?.change && <div className="card"><span className="lbl">Last time you wanted to adjust</span><p className="s15">"{last.change}"</p></div>}
      <h2>1. Look at your bars</h2>
      <div className="card">{areas.map((a) => { const w = m.wigOf.get(a.id)!, v = m.value(w); return <div key={a.id} className="stack" style={{ gap: 4 }}><div className="row between s14"><Link to={`/area/${a.id}`}>{w.title}</Link><span className="soft">{w.lag_type === 'yesno' ? (v >= 1 ? 'Reached' : 'Not yet') : `${amount(v, w.unit)} · ${pace(w, v, m.today).label}`}</span></div><Bar value={fraction(w, v)} tick={pace(w, v, m.today).expected} /></div> })}{!areas.length && <p className="s14 soft">No goals yet.</p>}</div>
      <h2>2. Name one win</h2>
      <Field label="Something that went well, however small" rows={2} maxLength={1000} value={f.win} set={(win) => setF({ ...f, win })} />
      {m.partnerId && <label className="check"><input type="checkbox" checked={f.share} onChange={(e) => setF({ ...f, share: e.target.checked })} />Show this win to {m.partnerName}</label>}
      <h2>3. Adjust one step</h2>
      <div className="card">{m.mySteps.map(({ lead, log }) => { const c = last30(lead, log, m.today); return <Link key={lead.id} to={`/step/${lead.id}`} className="row s14" style={{ minHeight: 44 }}><span className="grow">{recipe(lead)}</span><span className="soft" style={{ whiteSpace: 'nowrap' }}>{c.total ? `${c.done} of ${c.total}` : 'new'}</span></Link> })}</div>
      <Field label="What will you change next week? (optional)" rows={2} maxLength={1000} value={f.change} set={(change) => setF({ ...f, change })} />
      {m.partnerId && <p className="s14 soft">Together: is your split of steps still working for both of you?</p>}
      {ask && <><h2>4. Rate your areas again</h2><p className="s14 soft">It's been three months. How is each part of life today, from 1 to 10?</p><div className="stack tight">{rateable.map((a) => { const r = m.ratings.get(a.id)!.at(-1)!.rating; return <div key={a.id} className="card" style={{ flexDirection: 'row', alignItems: 'center', padding: '6px 12px' }}><span className="grow b">{a.name}</span><button className="stepper" aria-label={`Lower ${a.name}`} disabled={r === 1} onClick={() => act.rate(a, r - 1, m.today)}>−</button><b style={{ width: 28, textAlign: 'center' }}>{r}</b><button className="stepper" aria-label={`Raise ${a.name}`} disabled={r === 10} onClick={() => act.rate(a, r + 1, m.today)}>+</button></div> })}</div></>}
      <button className="btn push" style={{ flex: 'none' }} onClick={() => { if (ask) rateable.forEach((a) => { const r = m.ratings.get(a.id)!.at(-1)!; if (r.date !== m.today) act.rate(a, r.rating, m.today) }); save() }}>Finish check-in</button>
      <p className="s13 quiet center">{plural(m.reviews.filter((r) => r.owner_id === m.me).length, 'check-in')} so far</p>
    </Page>
  )
}

/** The links at the bottom of every email. A button does the work, so mail scanners can't trigger it. */
export function EmailLink() {
  const q = new URLSearchParams(location.search), what = q.get('do') === 'pause' ? 'pause' : 'stop', token = q.get('t') ?? ''
  const [state, setState] = useState<'ask' | 'done' | 'bad'>('ask')
  useEffect(() => { if (!token) setState('bad') }, [token])
  const go = async () => {
    const { data, error } = await supabase!.rpc('email_action', { link_token: token, what })
    setState(!error && data ? 'done' : 'bad')
  }
  return <Page title="Emails"><h1 style={{ marginTop: 40 }}>{state === 'done' ? (what === 'pause' ? 'Paused for 3 days' : 'Emails are off') : state === 'bad' ? 'This link didn’t work' : what === 'pause' ? 'Pause the emails for 3 days?' : 'Stop all emails?'}</h1>
    <p className="soft">{state === 'bad' ? 'You can change your emails in Settings, inside the app.' : state === 'done' ? 'Everything you wrote is safe. You can turn emails back on in Settings.' : 'Your plan and progress stay exactly as they are.'}</p>
    {state === 'ask' ? <button className="btn" style={{ flex: 'none' }} onClick={() => void go()}>{what === 'pause' ? 'Pause for 3 days' : 'Stop all emails'}</button> : <Link className="btn" style={{ flex: 'none' }} to="/">Open the app</Link>}</Page>
}
