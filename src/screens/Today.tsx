import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useState } from 'react'
import * as act from '../data/actions'
import { useModel, type Model } from '../data/model'
import { patch } from '../data/store'
import { addDays, diffDays, eachDay, longDate, nextMonday, shortDate } from '../lib/dates'
import { plural, recipe, vote } from '../lib/format'
import { dotFor, isPaused, isPlanned, last30, missRun, restLeft } from '../lib/rules'
import { reviewDue } from '../lib/rewards'
import type { Lead, Result } from '../lib/types'
import { Bar, Dots } from '../ui/charts'
import { Field, I, Icon, Page, SyncNote, toast } from '../ui/kit'

const PARTS = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']] as const

export function mark(m: Model, lead: Lead, identity: string, result: Result | null, day = m.today) {
  act.setCheckin(lead, day, result)
  if (!result) return
  if (result === 'skipped') return toast('Rest day planned. It’s not a miss.')
  const entry = lead.wig_id && (result === 'full' ? lead.increment : lead.floor_increment)
  toast(`${result === 'floor' ? 'Small counts. ' : ''}Vote cast for “${identity}”.${entry ? ' Your bar moved too.' : ''}`)
}

export function Today() {
  const m = useModel()
  const steps = m.todaySteps
  const left = steps.filter((s) => !s.log.has(m.today)).length
  const done = steps.length - left
  const one = m.missed.filter((x) => x.run === 1), more = m.missed.filter((x) => x.run > 1)
  const paused = m.mySteps.filter((s) => s.lead.status === 'active' && isPaused(s.lead, m.today))
  const soon = m.mySteps.filter((s) => s.lead.status === 'active' && s.lead.start_date > m.today)
  const j = m.journey
  const review = m.live && reviewDue(m.today, m.settings?.review_day ?? 0, m.reviews.filter((r) => r.owner_id === m.me).map((r) => r.date)) && m.mySteps.some((s) => s.lead.start_date < m.today)
  return (
    <Page title="Today" nav>
      <div className="stack tight"><span className="lbl">{longDate(m.today)}</span>
        <h1>{!steps.length ? 'Nothing planned today' : left ? `${plural(left, 'small step')} left today` : 'All done. See you tomorrow.'}</h1></div>
      {steps.length > 0 && <div className="row s13 soft"><div className="grow"><Bar value={done / steps.length} /></div>{done} of {steps.length} done</div>}
      <SyncNote />
      {[...more, ...one].slice(0, 2).map((x) => <Link key={x.lead.id} to={`/missed/${x.lead.id}`} className="card sand" style={{ flexDirection: 'row', alignItems: 'center' }}><span className="grow s14">{x.run === 1 ? <><b>Yesterday slipped by</b> for "{x.lead.action}". Just the 2-minute version today?</> : <><b>Let's make it easier, not harder.</b> "{x.lead.action}" hasn't fit your days lately.</>}</span><Icon d={I.next} /></Link>)}
      {PARTS.map(([k, name]) => {
        const list = steps.filter((s) => s.lead.part === k)
        return list.length > 0 && <section key={k} className="stack" style={{ gap: 8 }}><h2 className="lbl" style={{ letterSpacing: '.06em' }}>{name}</h2>{list.map((s) => <Step key={s.lead.id} m={m} lead={s.lead} result={s.log.get(m.today)} area={s.a ? s.area + (s.a.sharing === 'ours' ? ' · Ours' : '') : s.area} to={s.a ? `/area/${s.a.id}` : '/journey'} identity={s.a ? vote(s.a.identity, s.area) : 'I take time to reflect'} rest={!!s.a && restLeft(s.log, m.today) > 0} />)}</section>
      })}
      {!steps.length && <p className="soft">{soon.length ? `Your steps start ${soon[0].lead.start_date === addDays(m.today, 1) ? 'tomorrow' : shortDate(soon[0].lead.start_date)}. Rest well.` : m.live ? 'Enjoy the free day.' : 'Your daily steps will show up here.'}</p>}
      {review && <Link to="/review" className="card" style={{ flexDirection: 'row', alignItems: 'center' }}><span className="grow"><b>Weekly check-in</b><br /><span className="s14 soft">Five minutes: look at your bars, name one win, adjust one step.</span></span><Icon d={I.next} /></Link>}
      {j && !j.committed_at && <Link to={j.pace === 'small' && !m.live ? '/small' : '/journey'} className="card" style={{ flexDirection: 'row', alignItems: 'center' }}><span className="grow"><b>{j.pace === 'small' ? (m.live ? 'Finish designing your year' : 'Pick your first small step') : 'Design your year'}</b><br /><span className="s14 soft">{j.pace === 'small' ? (m.live ? 'The full journey is there when you’re ready.' : 'It takes about ten minutes.') : `${m.daysDone.length} of 7 stages done`}</span></span><Icon d={I.next} /></Link>}
      {paused.map((s) => { const p = s.lead.pauses.find((x) => m.today >= x.from && m.today <= x.to)!; return <div key={s.lead.id} className="row s14 soft"><span className="grow">"{s.lead.action}" is paused until {longDate(addDays(p.to, 1))}.</span><button className="link" onClick={() => act.resume(s.lead, m.today)}>Start again</button></div> })}
    </Page>
  )
}

function Step({ m, lead, result, area, identity, rest, to }: { m: Model; lead: Lead; result?: Result; area: string; identity: string; rest: boolean; to: string }) {
  const nav = useNavigate()
  const reflect = lead.kind === 'reflect'
  return (
    <div className={'step' + (result && result !== 'skipped' ? ' done' : '')}>
      <button className="ck" aria-pressed={!!result && result !== 'skipped'} aria-label={`${result ? 'Undo' : 'Mark done'}: ${recipe(lead)}`} onClick={() => mark(m, lead, identity, result ? null : 'full')}><Icon d={I.check} width={3} /></button>
      <div className="grow stack tight">
        <div className="row" style={{ gap: 6 }}><Link to={to} className="tag" style={{ textDecoration: 'none' }}>{area}</Link><span className="s12 quiet">{result === 'full' ? 'Done' : result === 'floor' ? 'Done, 2-minute version' : result === 'skipped' ? 'Rest day' : ''}</span></div>
        <div className="s15">{recipe(lead)}</div>
        {!result && <div className="row wrap">
          {reflect && <button className="mini" onClick={() => nav('/journey')}>Open it</button>}
          {lead.floor && <button className="mini" onClick={() => mark(m, lead, identity, 'floor')}>2-min version: {lead.floor}</button>}
          {rest && <button className="mini" onClick={() => mark(m, lead, identity, 'skipped')}>Plan a rest day</button>}
        </div>}
      </div>
    </div>
  )
}

export function Missed() {
  const m = useModel()
  const { id } = useParams()
  const [why, setWhy] = useState<'' | 'big' | 'time' | 'life'>('')
  const [floor, setFloor] = useState('')
  const [first] = useState(() => { const x = m.mySteps.find((s) => s.lead.id === id); return x ? missRun(x.lead, x.log, m.today) : 0 })
  const s = m.mySteps.find((x) => x.lead.id === id)
  if (!s) return <Navigate to="/today" replace />
  const { lead, log } = s, name = vote(s.a!.identity, s.area), result = log.get(m.today)
  const c = last30(lead, log, m.today)
  const week = [...eachDay(addDays(m.today, -6), m.today)].map((day) => ({ day, dot: dotFor(lead, log, day, m.today) }))
  const yesterday = addDays(m.today, -1)
  const forgot = isPlanned(lead, yesterday) && !log.has(yesterday) && yesterday > lead.start_date
  const because = m.journey?.because.trim()
  const card = <div className="card"><div>{recipe(lead)}</div><Dots days={week} week /><p className="s13 soft">{c.done} of the last {plural(c.total, 'planned day')}. Nothing was reset.</p></div>
  const acts = <div className="stack" style={{ gap: 8 }}>
    <button className="btn" style={{ flex: 'none' }} onClick={() => mark(m, lead, name, 'floor')}>Do the 2-minute version: {lead.floor}</button>
    <button className="btn alt" style={{ flex: 'none' }} onClick={() => mark(m, lead, name, 'full')}>I'll do the full step today</button>
    {restLeft(log, m.today) > 0 && <button className="btn alt" style={{ flex: 'none' }} onClick={() => mark(m, lead, name, 'skipped')}>Plan a rest day</button>}
    {forgot && <button className="link" onClick={() => mark(m, lead, name, 'full', yesterday)}>I did it yesterday, I just forgot to tick it</button>}
  </div>
  const said = <div className="card mint" role="status"><h2>{result === 'skipped' ? 'Rest day planned.' : result === 'floor' ? 'That one counts.' : 'Back at it.'}</h2><p className="s14">{result === 'skipped' ? 'A planned rest is not a miss. See you tomorrow.' : `A full vote for “${name}”.`}</p><div className="row"><Link className="btn small" to="/today">Back to today</Link><button className="btn alt small" onClick={() => mark(m, lead, name, null)}>Undo</button></div></div>
  const reason = because && <div className="card sand"><span className="lbl">You wrote: this matters to me because…</span><p className="s15">"{because}"</p></div>
  if (first <= 1) return (
    <Page title="Rest days happen" back={{ to: '/today', label: 'Today' }}><h1>Rest days happen.</h1><p className="soft">One missed day doesn't slow a habit down. The only rule: try not to miss twice.</p>{card}{result ? said : acts}{reason}</Page>
  )
  const fresh = first >= 7
  const monday = nextMonday(m.today), away = diffDays(monday, m.today)
  return (
    <Page title="Let's make it easier" back={{ to: '/today', label: 'Today' }}>
      <h1>{fresh ? 'New week, clean page.' : "Let's make it easier, not harder."}</h1>
      <p className="soft">{fresh ? 'It’s been a while, and that’s fine. Your history stays. Pick a fresh start, or change the step so it fits.' : 'Two days off usually means the step doesn’t fit your day yet. That’s a design problem, not a you problem.'}</p>
      {card}
      {result ? said : <>
        <div className="stack tight"><span className="label" id="why">What got in the way?</span><div className="row wrap" role="group" aria-labelledby="why">{([['big', "It's too big"], ['time', 'Wrong time of day'], ['life', 'Life happened']] as const).map(([k, t]) => <button key={k} className={'chip' + (why === k ? ' on' : '')} aria-pressed={why === k} onClick={() => setWhy(k)}>{t}</button>)}</div></div>
        {why === 'big' && <div className="card mint"><p className="s14">Make the 2-minute version your whole step for now. You can grow it again later.</p><Field label="Your smaller step" value={floor || lead.floor} set={setFloor} /><button className="btn" onClick={() => { patch('leads', lead.id, { action: (floor || lead.floor).trim(), floor: (floor || lead.floor).trim(), increment: lead.floor_increment, grow_asked_at: null }); toast('Updated. Your history stays exactly as it was.'); setWhy('') }}>Use this smaller step</button></div>}
        {why === 'time' && <div className="card mint"><p className="s14">Keep the step and tie it to a moment that's easier to keep.</p><Link className="btn" to={`/step/${lead.id}`}>Move it to another moment</Link></div>}
        {why === 'life' && <div className="card mint"><p className="s14">Pause until Monday. No grey dots while it's paused, and Monday is a natural fresh start{away <= 1 ? ', starting tomorrow' : ''}.</p><button className="btn" onClick={() => { act.pauseUntilMonday(lead, m.today); toast('Paused until Monday.') }}>Pause until {shortDate(monday)}</button></div>}
        {isPaused(lead, m.today) ? <p className="card">Paused until {shortDate(monday)}. See you then.</p> : <><p className="s14 soft">Or simply start again today:</p>{acts}</>}
      </>}
      {reason}
    </Page>
  )
}
