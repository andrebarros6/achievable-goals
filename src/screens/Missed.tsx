import { Link, Navigate, useParams } from 'react-router-dom'
import { useState } from 'react'
import * as act from '../data/actions'
import { useModel, type Model } from '../data/model'
import { patch } from '../data/store'
import { addDays, diffDays, eachDay, nextMonday, shortDate } from '../lib/dates'
import { plural, recipe, vote } from '../lib/format'
import { dotFor, isPaused, isPlanned, last30, missRun, restLeft } from '../lib/rules'
import type { Lead, Result } from '../lib/types'
import { Dots } from '../ui/charts'
import { Field, Page, toast } from '../ui/kit'

export function mark(m: Model, lead: Lead, identity: string, result: Result | null, day = m.today) {
  act.setCheckin(lead, day, result)
  if (!result) return
  if (result === 'skipped') return toast('Rest day planned. It’s not a miss.')
  const entry = lead.wig_id && (result === 'full' ? lead.increment : lead.floor_increment)
  toast(`${result === 'floor' ? 'Small counts. ' : ''}Vote cast for “${identity}”.${entry ? ' Your bar moved too.' : ''}`)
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
        {why === 'life' && <div className="card mint"><p className="s14">Pause until Monday. No missed days while it's paused, and Monday is a natural fresh start{away <= 1 ? ', starting tomorrow' : ''}.</p><button className="btn" onClick={() => { act.pauseUntilMonday(lead, m.today); toast('Paused until Monday.') }}>Pause until {shortDate(monday)}</button></div>}
        {isPaused(lead, m.today) ? <p className="card">Paused until {shortDate(monday)}. See you then.</p> : <><p className="s14 soft">Or simply start again today:</p>{acts}</>}
      </>}
      {reason}
    </Page>
  )
}
