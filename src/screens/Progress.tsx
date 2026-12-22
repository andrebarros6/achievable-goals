import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import * as act from '../data/actions'
import { ratingPair, useModel, type Model } from '../data/model'
import { del, patch } from '../data/store'
import { addDays, DAY_NAMES, eachDay, fullDate, longDate, monthYear, shortDate } from '../lib/dates'
import { amount, num, outOf, parseNum, plural, recipe, vote, wigLine } from '../lib/format'
import { badges, recap, recapMonths, votesOf, yearPath } from '../lib/rewards'
import { addScores, alignment, dotFor, fraction, isPaused, last30, milestones, pace, pct, previous30, reached, readyToGrow, sortEntries } from '../lib/rules'
import type { Area, Lead, Wig } from '../lib/types'
import { Bar, Dots, Radar, YearPath } from '../ui/charts'
import { Chip, Field, I, Icon, Page, Seg, SyncNote, toast } from '../ui/kit'
import { GoalForm, IfThenForm, StepForm } from './Editors'
import { Gap, Sharing } from './Journey'
import { mark } from './Today'

const CARD_ROW = { flexDirection: 'row', alignItems: 'center', gap: 14 } as const
export const who = (m: Model, a: Area) => (a.sharing === 'ours' ? 'Ours' : m.isMine(a) ? (m.coupleMode ? (a.sharing === 'cheer' ? 'Mine, shared' : 'Mine') : '') : m.partnerName)

export function Progress() {
  const m = useModel()
  const [show, setShow] = useState<'all' | 'mine' | 'ours'>('all')
  const left = m.todaySteps.filter((s) => !s.log.has(m.today)).length, n = m.todaySteps.length
  const votes = votesOf(m.yearData).length
  const cards = m.activeAreas.filter((a) => show === 'all' || (show === 'ours' ? a.sharing === 'ours' : m.isMine(a) && a.sharing !== 'ours'))
  const got = badges(m.yearData).filter((b) => b.earned).length
  return (
    <Page title="Progress" nav wide>
      <div className="stack tight"><span className="lbl">{longDate(m.today)}</span><h1>How you're tracking</h1>{(m.plan?.vision || m.couple?.shared_vision) && <p className="s15 soft">"{m.plan?.vision || m.couple?.shared_vision}"</p>}</div>
      <SyncNote />
      <div className="cols">
        <div className="stack" style={{ gap: 16 }}>
          <Link to="/today" className="card solid" style={CARD_ROW}><span className="grow stack tight"><b style={{ fontSize: 17 }}>{!n ? 'Nothing planned today' : left ? `${plural(left, 'small step')} left today` : 'All done for today'}</b>{n > 0 && <span className="s13">{n - left} of {n} done</span>}</span><Icon d={I.next} /></Link>
          <Link to="/year" className="card" style={CARD_ROW}><YearPath small data={yearPath(m.yearData)} /><span className="grow"><b>Your year · {plural(votes, 'vote')} cast</b><br /><span className="s13 soft">{got ? `${plural(got, 'badge')} earned` : 'Every check-in is a vote'}</span></span><Icon d={I.next} /></Link>
          <Alignment m={m} />
          <Balance m={m} />
        </div>
        <div className="stack" style={{ gap: 16 }}>
          {m.coupleMode && m.partnerId && <Seg label="Show goals" value={show} set={setShow} options={[['mine', 'Mine'], ['ours', 'Ours'], ['all', 'All']]} />}
          <h2 className="sr">Goals by area</h2>
          {cards.map((a) => <AreaCard key={a.id} m={m} a={a} />)}
          {!m.activeAreas.length && <div className="card"><p className="s15 soft">Your areas and goals will show up here as you design your year.</p><Link className="btn small" to={m.journey?.pace === 'small' ? '/small' : '/journey'}>{m.journey?.pace === 'small' ? 'Pick an area' : 'Go to my journey'}</Link></div>}
          {m.live && <Link className="link" to="/areas">Add or change areas</Link>}
          {cards.length > 0 && <p className="s12 quiet">The dark tick on each bar is where you'd be today at a steady pace. Progress is only ever compared with your own past.</p>}
        </div>
      </div>
    </Page>
  )
}

function Alignment({ m }: { m: Model }) {
  const now = alignment(m.goals, m.stepsForGoal, m.today), before = alignment(m.goals, m.stepsForGoal, m.today, 30)
  const loose = m.myAreas.filter((a) => { const w = m.wigOf.get(a.id); return w && !m.goalOf(w) })
  if (now.value === null || !m.live) return <div className="card"><span className="lbl">Alignment</span><p className="s15 b">Not set yet</p><p className="s14 soft">{m.goals.length ? 'It starts once your daily steps do.' : 'Name your lifetime goals and this shows how well your daily steps serve them.'}</p></div>
  return (
    <div className="card">
      <div className="row between"><span className="lbl">Alignment</span><span className="s12 quiet">last 30 days</span></div>
      <div className="row" style={{ alignItems: 'baseline' }}><span className="big">{now.value}</span><span className="s14 soft">{!before.counted ? 'your first month' : now.value === before.value ? 'same as last month' : now.value > before.value! ? `up from ${before.value} last month` : `last month ${before.value}`}</span></div>
      <p className="s13 soft">How well your daily steps serve your lifetime goals, from 0 to 100.</p>
      {now.rows.map((r) => <div key={r.goal.id} className="stack" style={{ gap: 4 }}><div className="row between s13"><span>{r.goal.text}</span><b style={{ whiteSpace: 'nowrap' }}>{r.hasStep ? `${pct(r.score)}%` : 'no step yet'}</b></div><Bar size="thin" value={pct(r.score) / 100} /></div>)}
      {now.rows.filter((r) => !r.hasStep).slice(0, 2).map((r) => <Gap key={r.goal.id} goal={r.goal} />)}
      {m.goals.filter((g) => g.status === 'resting').map((g) => <div key={g.id} className="row s13 quiet"><span className="grow">"{g.text}" is resting this year</span><button className="link" style={{ minHeight: 32 }} onClick={() => patch('lifetime_goals', g.id, { status: 'active' })}>Bring back</button></div>)}
      {loose.length > 0 && <p className="s13 soft">Not linked to a lifetime goal: {loose.map((a, i) => <span key={a.id}>{i > 0 && ', '}<Link to={`/goal/${a.id}`}>{a.name}</Link></span>)}</p>}
    </div>
  )
}
function Balance({ m }: { m: Model }) {
  const [cmp, setCmp] = useState<'year' | 'start'>('start')
  const rated = m.areas.filter((a) => m.ratings.get(a.id)?.length && (a.active || m.isMine(a))).slice(0, 8)
  if (!rated.length) return null
  const pairs = rated.map((a) => ({ a, p: ratingPair(m.ratings.get(a.id), m.today, cmp, m.year)! }))
  const old = pairs.some(({ a }) => m.ratings.get(a.id)![0].date <= addDays(m.today, -365))
  const thenLabel = monthYear(pairs.map((x) => x.p.then.date).sort()[0]), nowLabel = monthYear(pairs.map((x) => x.p.now.date).sort().at(-1)!)
  const axes = pairs.map(({ a, p }) => ({ name: a.name, now: p.now.rating, then: p.then.rating }))
  const moved = axes.some((x) => x.now !== x.then)
  return (
    <div className="card">
      <div className="row between"><span className="lbl">Life balance</span><span className="s12 quiet">your 1 to 10 ratings</span></div>
      {old && <Seg label="Compare with" value={cmp} set={setCmp} options={[['year', 'vs a year ago'], ['start', 'vs January']]} />}
      {axes.length >= 3 && <Radar axes={axes} nowLabel={nowLabel} thenLabel={nowLabel === thenLabel ? 'Your start' : thenLabel} />}
      <div className="tiles">{axes.map((x) => <div key={x.name} className="tile"><div className="quiet">{x.name}</div><b>{x.now}/10</b> {moved && <span className="quiet">{x.now === x.then ? 'same' : x.now > x.then ? `+${x.now - x.then}` : `−${x.then - x.now}`}</span>}</div>)}</div>
      <p className="s12 quiet">You rate each area every three months. {moved ? 'It shows how your whole life has shifted, not just the goals.' : 'This is your starting point.'}</p>
    </div>
  )
}

function AreaCard({ m, a }: { m: Model; a: Area }) {
  const w = m.wigOf.get(a.id), tag = who(m, a), theirs = !m.canEdit(a)
  const head = <div className="row"><h3>{a.name}</h3>{tag && <span className={'tag' + (theirs ? ' amber' : '')}>{tag}</span>}</div>
  if (!w) return theirs ? null : <Link className="card" to={`/goal/${a.id}`}>{head}<span className="s14 soft">No goal yet. Add one when you're ready.</span></Link>
  const v = m.value(w), p = pace(w, v, m.today)
  const steps = (m.leadsOf.get(w.id) ?? []).filter((l) => l.status === 'active').map((l) => ({ l, log: m.log(l.id, m.doesIt(l, m.me) ? m.me : l.assignee ?? a.owner_id) }))
  const now = addScores(steps.map((s) => last30(s.l, s.log, m.today))), was = addScores(steps.map((s) => previous30(s.l, s.log, m.today)))
  return (
    <Link className="card" to={`/area/${a.id}`}>
      {head}
      <span className="s14 soft">{wigLine(w)}</span>
      <Bar value={fraction(w, v)} split={theirs ? 0 : undefined} tick={w.lag_type === "yesno" ? undefined : p.expected} />
      <div className="row between s13"><Amount w={w} v={v} />{w.lag_type !== 'yesno' && <span className="soft" style={{ textAlign: 'right' }}>{p.label}</span>}</div>
      <hr /><span className="s12 quiet">{!steps.length ? 'No daily step yet' : !now.total ? 'Steps have just started' : `Steps done, last 30 days: ${now.done} of ${now.total}${was.total ? ` · the 30 before: ${was.done} of ${was.total}` : ''}`}</span>
    </Link>
  )
}
function Amount({ w, v }: { w: Wig; v: number }) {
  if (w.lag_type === 'yesno') return <span><b>{v >= 1 ? 'Reached' : 'Not yet'}</b></span>
  return <span><b>{outOf(v, w.to_value, w.unit)[0]}</b> of {outOf(v, w.to_value, w.unit)[1]} · {Math.round(fraction(w, v) * 100)}%</span>
}

export function AreaPage() {
  const m = useModel()
  const { id } = useParams()
  const a = m.areas.find((x) => x.id === id)
  if (!a) return <Navigate to="/progress" replace />
  const w = m.wigOf.get(a.id), edit = m.canEdit(a), tag = who(m, a)
  const goal = w && m.goals.find((g) => g.id === m.goalOf(w))
  const steps = (w && m.leadsOf.get(w.id)) ?? []
  return (
    <Page title={a.name} nav back={{ to: '/progress', label: 'Progress' }}>
      <div className="stack tight"><div className="row"><h1>{a.name}</h1>{tag && <span className={'tag' + (edit ? '' : ' amber')}>{tag}</span>}</div>
        {a.identity && <p className="b">{a.identity}</p>}
        {goal && <p className="s14 quiet">Moves you toward: {goal.text}</p>}
        {m.plan?.why && edit && <p className="s14 quiet">Why: {m.plan.why}</p>}
        {edit && <Link className="link" to={`/areas/${a.id}`}>Edit area</Link>}</div>
      {w ? <GoalCard m={m} a={a} w={w} edit={edit} /> : edit && <Link className="btn" style={{ flex: 'none' }} to={`/goal/${a.id}`}>Add a goal for this year</Link>}
      {w && <>
        <div className="row between"><h2>Daily steps</h2><span className="s13 quiet">the levers you control</span></div>
        {steps.map((l) => <StepCard key={l.id} m={m} a={a} l={l} edit={edit} />)}
        {edit && <Link className="link" to={`/step/new/${a.id}`}>Add a step</Link>}
        {steps.length > 0 && <Grid m={m} a={a} steps={steps} />}
        {(w.if_then || edit) && <div className="card sand"><span className="lbl">If-then plan</span>{w.if_then ? <p className="s15">If {w.obstacle || 'it gets hard'}, then {w.if_then}.</p> : <p className="s14 soft">No plan yet for a hard day.</p>}{edit && <Link className="link" to={`/plan/${a.id}`}>{w.if_then ? 'Change the plan' : 'Make a plan'}</Link>}</div>}
      </>}
    </Page>
  )
}
function GoalCard({ m, a, w, edit }: { m: Model; a: Area; w: Wig; edit: boolean }) {
  const [adding, setAdding] = useState(false), [all, setAll] = useState(false)
  const [val, setVal] = useState(''), [note, setNote] = useState(''), [date, setDate] = useState(m.today)
  const v = m.value(w), p = pace(w, v, m.today), es = m.entries(w), ms = milestones(w), next = ms.find((x) => !reached(w, v, x))
  const yes = w.lag_type === 'yesno', joint = a.sharing === 'ours' && !!m.partnerId && w.lag_type === 'sum'
  const theirs = es.filter((e) => e.user_id === m.partnerId).reduce((s, e) => s + e.value, 0)
  const mine = es.filter((e) => e.user_id === m.me).reduce((s, e) => s + e.value, 0)
  const range = w.to_value - w.from_value, f = fraction(w, v)
  const n = parseNum(val)
  const add = () => {
    if (n === null) return
    act.addEntry(w, date, n, note.trim())
    toast('Added.')
    setVal(''); setNote(''); setAdding(false)
  }
  const shown = sortEntries(es).reverse()
  return (
    <div className="card">
      <div className="row between"><span className="lbl">This year's goal</span>{edit && <Link className="link" style={{ minHeight: 24 }} to={`/goal/${a.id}`}>Edit</Link>}</div>
      <div className="b">{wigLine(w)}</div>
      {yes ? <div className="row between"><span className="big" style={{ fontSize: 30 }}>{v >= 1 ? 'Reached' : 'Not yet'}</span>{edit && <button className={'btn small' + (v >= 1 ? ' alt' : '')} onClick={() => { if (v >= 1) { const mineIds = es.filter((e) => e.user_id === m.me).map((e) => e.id); del('lag_entries', ...mineIds) } else { act.addEntry(w, m.today, 1, ''); toast('You did it.') } }}>{v >= 1 ? 'Undo' : 'Mark as reached'}</button>}</div> : <>
        <div className="row wrap" style={{ alignItems: 'baseline' }}><span className="big" style={{ fontSize: 34 }}>{outOf(v, w.to_value, w.unit)[0]}</span><span className="soft">of {amount(w.to_value, w.unit)} · {Math.round(f * 100)}%</span></div>
        <Bar size="thick" value={f} tick={p.expected} split={!edit ? 0 : joint && theirs > 0 && range > 0 ? Math.max(0, f - theirs / range) : undefined} />
        <div className="row wrap s13">{joint && <><span className="row" style={{ gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--green)' }} />{m.myName} {amount(mine, w.unit)}</span><span className="row" style={{ gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--amber)' }} />{m.partnerName} {amount(theirs, w.unit)}</span></>}<span className="soft right">{p.label}</span></div>
        <div className="ms" aria-hidden="true">{ms.slice(-8).map((x) => <span key={x} className={reached(w, v, x) ? 'got' : x === next ? 'next' : ''}>{x >= 10000 ? num(x / 1000) + 'k' : num(x)}</span>)}</div>
        <p className="s13 soft">{next === undefined ? 'You reached your goal.' : `Next milestone: ${amount(next, w.unit)}, ${amount(Math.abs(next - v), w.unit)} to go.`}</p>
        {edit && (adding ? <form className="stack" onSubmit={(e) => { e.preventDefault(); add() }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><Field label={(w.lag_type === 'sum' ? 'How much to add' : 'Where you are now') + (w.unit ? ` (${w.unit})` : '')} inputMode="decimal" value={val} set={setVal} autoFocus /><Field label="Date" type="date" value={date} set={(d) => d && setDate(d)} /></div>
          <Field label="Note (optional)" value={note} set={setNote} />
          {w.lag_type === 'sum' && <p className="s13 quiet">Took something out? Add it with a minus. That's part of real life.</p>}
          <div className="row"><button type="button" className="btn alt" onClick={() => setAdding(false)}>Cancel</button><button className="btn" disabled={n === null || date > m.today}>Add</button></div>
        </form> : <button className="btn alt" style={{ flex: 'none' }} onClick={() => setAdding(true)}>{w.lag_type === 'sum' ? 'Add progress' : 'Log where you are now'}</button>)}
        {es.length > 0 && <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Hide entries' : `See ${plural(es.length, 'entry', 'entries')}`}</button>}
        {all && <div className="stack tight">{shown.slice(0, 60).map((e) => <div key={e.id} className="row s13"><span className="quiet" style={{ width: 54 }}>{shortDate(e.date)}</span><span className="grow">{w.lag_type === 'sum' && e.value > 0 ? '+' : ''}{amount(e.value, w.unit)}{e.note && ` · ${e.note}`}{joint && ` · ${m.nameOf(e.user_id)}`}</span>{e.user_id === m.me && !e.checkin_id && <button className="link" style={{ minHeight: 32 }} aria-label={`Remove entry of ${shortDate(e.date)}`} onClick={() => del('lag_entries', e.id)}>Remove</button>}</div>)}</div>}
      </>}
    </div>
  )
}
function everyDay(l: Lead) { return l.days.length === 7 ? 'every day' : [1, 2, 3, 4, 5, 6, 0].filter((d) => l.days.includes(d)).map((d) => DAY_NAMES[d].slice(0, 3)).join(', ') }
export function CheerButton({ m, id, text }: { m: Model; id: string; text: string }) {
  const on = m.cheers.some((c) => c.checkin_id === id && c.from_user === m.me)
  return <button className={'btn small' + (on ? '' : ' alt')} aria-pressed={on} aria-label={`Cheer: ${text}`} onClick={() => act.toggleCheer(id)}><Icon d={I.heart} size={18} />{on ? 'Cheered' : 'Cheer'}</button>
}
function StepCard({ m, a, l, edit }: { m: Model; a: Area; l: Lead; edit: boolean }) {
  const mine = edit && m.doesIt(l, m.me), them = l.everyone ? m.partnerId : l.assignee
  const user = mine ? m.me : them ?? a.owner_id, log = m.log(l.id, user), r = log.get(m.today), c = last30(l, log, m.today)
  const theirs = !mine && log.get(m.today) && log.get(m.today) !== 'skipped'
  const grow = mine && readyToGrow(l, log, m.today)
  const owner = l.everyone ? 'Both' : m.nameOf(l.assignee)
  const planned = l.status === 'active' && l.start_date <= m.today && l.days.includes(new Date(m.today + 'T00:00:00Z').getUTCDay()) && !isPaused(l, m.today)
  return (
    <div className="card">
      <div className="row">{m.coupleMode && a.sharing !== 'private' && <span className={'tag' + (mine ? '' : ' amber')}>{owner}</span>}<span className="s12 quiet">{l.status === 'draft' ? 'starts when the plan is committed' : l.start_date > m.today ? `starts ${shortDate(l.start_date)}` : isPaused(l, m.today) ? 'paused' : everyDay(l)}</span>{edit && <Link className="link right" style={{ minHeight: 24 }} to={`/step/${l.id}`}>Edit</Link>}</div>
      <div>{recipe(l)}</div>
      {l.floor && <div className="s13 quiet">2-minute version: {l.floor}</div>}
      {mine && planned && <div className="row"><button className={'btn' + (r === 'full' ? '' : ' alt')} aria-pressed={r === 'full'} onClick={() => mark(m, l, vote(a.identity, a.name), r === 'full' ? null : 'full')}><Icon d={I.check} size={18} width={2.5} />{r === 'full' ? 'Done today' : 'Mark done'}</button><button className={'btn' + (r === 'floor' ? '' : ' alt')} aria-pressed={r === 'floor'} onClick={() => mark(m, l, vote(a.identity, a.name), r === 'floor' ? null : 'floor')}>2-min version</button></div>}
      {mine && isPaused(l, m.today) && <button className="link" onClick={() => act.resume(l, m.today)}>Start again today</button>}
      {!mine && a.sharing !== 'private' && l.status === 'active' && <div className="row"><span className="grow s14 soft">{theirs ? `Done today by ${m.nameOf(user)}` : 'Not checked in yet today'}</span>{theirs && <CheerButton m={m} id={act.checkinId(l.id, user, m.today)} text={l.action} />}</div>}
      {c.total > 0 && <div className="row s12 soft"><div className="grow"><Bar size="thin" value={c.done / c.total} split={mine ? undefined : 0} /></div>{c.done} of {plural(c.total, 'planned day')}</div>}
      {grow && <div className="card mint"><b className="s15">This one is becoming part of you.</b><p className="s14">Want to make it slightly bigger? Only if it feels easy.</p><div className="row"><Link className="btn small" to={`/step/${l.id}/grow`}>Make it 1% bigger</Link><button className="link" style={{ alignSelf: 'center' }} onClick={() => patch('leads', l.id, { grow_asked_at: m.today })}>Keep it as it is</button></div></div>}
    </div>
  )
}
function Grid({ m, a, steps }: { m: Model; a: Area; steps: Lead[] }) {
  const from = addDays(m.today, -27)
  const rows = steps.filter((l) => l.status === 'active').flatMap((l) => (l.everyone ? [m.canEdit(a) ? m.me : a.owner_id, ...(m.partnerId && a.sharing === 'ours' ? [m.partnerId] : [])] : [l.assignee ?? a.owner_id]).map((u) => ({ l, u })))
  if (!rows.length) return null
  return <div className="card"><div className="row between"><span className="lbl">Last 4 weeks</span><span className="s12 quiet">green done · ring rest · grey missed</span></div>
    {rows.map(({ l, u }) => <div key={l.id + u} className="stack tight"><span className="s13 b">{m.coupleMode && a.sharing !== 'private' ? `${m.nameOf(u)} · ` : ''}{l.action}</span><Dots days={[...eachDay(from, m.today)].map((day) => ({ day, dot: dotFor(l, m.log(l.id, u), day, m.today) }))} /></div>)}
    <p className="s12 quiet">No streaks, no resets. A missed day is just a grey dot.</p></div>
}

export function GoalPage() {
  const m = useModel(), nav = useNavigate(), { id } = useParams()
  const a = m.myAreas.find((x) => x.id === id)
  if (!a) return <Navigate to="/progress" replace />
  const isNew = !m.wigOf.get(a.id)
  return <Page title="Yearly goal" back={`/area/${a.id}`}><span className="lbl">{a.name}</span><h1 style={{ fontSize: 26 }}>{isNew ? 'The one goal that matters most this year' : 'Change this goal'}</h1><GoalForm m={m} area={a} done={() => nav(isNew ? `/step/new/${a.id}` : `/area/${a.id}`)} /></Page>
}
export function StepPage() {
  const m = useModel(), nav = useNavigate(), { id, area, grow } = useParams()
  const lead = m.myAreas.flatMap((a) => { const w = m.wigOf.get(a.id); return (w && m.leadsOf.get(w.id)) ?? [] }).find((l) => l.id === id)
  const a = area ? m.myAreas.find((x) => x.id === area) : lead && m.areaOfWig.get(lead.wig_id!)
  const w = a && m.wigOf.get(a.id)
  if (!a || !w) return <Navigate to="/progress" replace />
  return <Page title="Daily step" back={`/area/${a.id}`}><span className="lbl">{a.name}</span><h1 style={{ fontSize: 26 }}>{grow ? 'Slightly bigger, still easy' : lead ? 'Change this step' : 'One small daily step'}</h1>{grow && <p className="soft">Add about 1%, not double. You can always go back.</p>}<StepForm m={m} area={a} wig={w} lead={lead} live growing={!!grow} done={() => nav(`/area/${a.id}`)} /></Page>
}
export function PlanPage() {
  const m = useModel(), nav = useNavigate(), { id } = useParams()
  const a = m.myAreas.find((x) => x.id === id), w = a && m.wigOf.get(a.id)
  if (!a || !w) return <Navigate to="/progress" replace />
  return <Page title="Plan for a hard day" back={`/area/${a.id}`}><h1 style={{ fontSize: 26 }}>Plan for a hard day</h1><IfThenForm area={a} wig={w} done={() => nav(`/area/${a.id}`)} /></Page>
}
export function AreasPage() {
  const m = useModel(), nav = useNavigate(), { id } = useParams()
  const [name, setName] = useState('')
  const a = m.areas.find((x) => x.id === id && m.canEdit(x))
  if (a) return <Page title={a.name} back={`/area/${a.id}`}><h1>{a.name}</h1>
    <Field label="Name" value={a.name} set={(v) => v && patch('areas', a.id, { name: v })} maxLength={60} />
    <Field label="Who I want to be here" value={a.identity} set={(identity) => patch('areas', a.id, { identity })} maxLength={500} placeholder="I am someone who…" />
    {m.coupleMode && m.isMine(a) && <Sharing m={m} area={a} />}
    {m.isMine(a) && <button className="link danger" onClick={() => { patch('areas', a.id, { active: false }); nav('/progress') }}>Put this area aside</button>}
    <Link className="btn push" style={{ flex: 'none' }} to={`/area/${a.id}`}>Done</Link></Page>
  const mine = m.areas.filter(m.isMine), n = m.myAreas.length
  const add = () => { const t = name.trim(); if (t) { act.addArea(t, m.year, m.areas.length); setName('') } }
  return <Page title="Areas" back="/progress"><h1>Your areas</h1><p className="soft">Focus on up to 7. An area you put aside keeps its history.</p>
    <div className="row wrap">{mine.map((x) => <Chip key={x.id} on={x.active} onClick={() => (x.active || n < 7) && patch('areas', x.id, { active: !x.active })}>{x.name}</Chip>)}</div>
    <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); add() }}><div className="grow"><Field label="Add your own" value={name} set={setName} maxLength={60} /></div><button className="btn alt small" disabled={!name.trim() || n >= 7}>Add</button></form>
    <Link className="btn push" style={{ flex: 'none' }} to="/progress">Done</Link></Page>
}

export function YearPage() {
  const m = useModel(), d = m.yearData, path = yearPath(d), list = badges(d)
  const months = recapMonths(d), [pick, setPick] = useState(months[0])
  const r = pick ? recap(d, pick) : null
  const near = list.filter((b) => !b.earned && b.progress && b.progress.n > 0).sort((a, b) => b.progress!.n / b.progress!.of - a.progress!.n / a.progress!.of)[0]
  const votes = votesOf(d).length
  const marks = path.marks.filter((x) => x.kind !== 'rest').slice(-5)
  return (
    <Page title="Your year" nav back={{ to: '/progress', label: 'Progress' }}>
      <div className="stack tight"><span className="lbl">Your year · {m.year}</span><h1 style={{ fontSize: 44 }}>{num(votes)} <span style={{ fontSize: 22 }}>{votes === 1 ? 'vote' : 'votes'} cast</span></h1><p className="s15 soft">Every check-in is a vote for who you want to become. This number only goes up.</p></div>
      <div className="card"><h2 className="s15">Your year path</h2><YearPath data={path} />
        {marks.map((x, i) => <div key={i} className="row s13 soft" style={{ gap: 8 }}><i style={{ width: 14, height: 14, borderRadius: 7, flex: 'none', background: x.kind === 'journey' ? 'var(--amber)' : 'var(--green)' }} /><span><b style={{ color: 'var(--ink)' }}>{x.title}</b> · {fullDate(x.detail)}</span></div>)}
        <p className="s12 quiet">Your path grows with every vote. A missed day adds nothing and leaves no mark, so a slow week is just a shorter stretch.</p></div>
      <div className="card"><div className="row between"><h2 className="s15">Monthly recap</h2><span className="s12 quiet">You vs past you</span></div>
        {months.length > 1 && <div className="row wrap">{months.slice(0, 6).map((x) => <Chip key={x} on={x === pick} onClick={() => setPick(x)}>{monthYear(x + '-01').replace(` ${m.year}`, '')}</Chip>)}</div>}
        {r ? <><h3>{r.title}</h3><p className="s14 soft">{r.lead}</p>{r.rows.map((x) => <div key={x.k} className="row between s14 top"><span className="soft">{x.k}</span><b style={{ textAlign: 'right' }}>{x.v}</b></div>)}<div className="tile s13" style={{ padding: 12 }}>{r.note}</div></> : <p className="s14 soft">Your first recap arrives on the 1st of next month. From then on, it compares you with the month before.</p>}</div>
      <div className="card"><h2 className="s15">Badges</h2><p className="s13 soft">Earned once, kept forever. None of them count days in a row.</p>
        <div className="tiles">{[...list].sort((a, b) => (a.earned ? 0 : 1) - (b.earned ? 0 : 1)).map((b) => <div key={b.id} className={'badge' + (b.earned ? ' got' : '')}><span aria-hidden="true">{b.icon}</span><b>{b.name}</b><span className="quiet">{b.earned ? shortDate(b.earned) : b.progress ? `${b.progress.n} of ${num(b.progress.of)}` : 'Not yet'}</span></div>)}</div>
        {near && <p className="s13 soft">Closest: {near.name}, {num(near.progress!.of - near.progress!.n)} to go.</p>}</div>
    </Page>
  )
}
