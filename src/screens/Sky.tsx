// Today, This year and Life: one sky at three distances. All three stay on the page, so moving between them can be shown.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import * as act from '../data/actions'
import { useModel, type Model } from '../data/model'
import { addDays, longDate, shortDate } from '../lib/dates'
import { num, outOf, plural, recipe } from '../lib/format'
import { reviewDue, votesOf } from '../lib/rewards'
import { addScores, fraction, isPaused, last30, pace, previous30, restLeft } from '../lib/rules'
import type { Result, Wig } from '../lib/types'
import { Bar } from '../ui/charts'
import { I, Icon, Nav, Seg, SyncNote } from '../ui/kit'
import { colour, flight, OnePercent, ShootingStar, skyLayout, Star, TurningSky, type Flight, type SkyLayout } from '../ui/sky'
import { Alignment, Balance, Kept, Recap } from './Areas'

type View = 'today' | 'year' | 'life'
const TITLE: Record<View, string> = { today: 'Today', year: 'This year', life: 'Life' }

export function Sky() {
  const m = useModel()
  const view = useLocation().pathname.slice(1) as View
  const sky = useMemo(() => skyLayout(m), [m])
  const [picked, setPicked] = useState(0), [ahead, setAhead] = useState<0 | 1 | 2>(0)
  const main = useRef<HTMLElement>(null)
  const slide = (y: number) => main.current?.style.setProperty('--slide', `${-y}px`) // the sky scrolls along with its labels
  useEffect(() => { document.title = TITLE[view]; main.current?.querySelectorAll('.layer,.panel').forEach((x) => { x.scrollTop = 0 }); slide(0) }, [view])
  const wigsOf = (goal: number) => m.myAreas.flatMap((a) => { const w = m.wigOf.get(a.id); return w && m.goalOf(w) === m.skyGoals[goal]?.id ? [{ a, w }] : [] })
  const reachedGoal = (goal: number) => { const ws = wigsOf(goal); return m.skyGoals[goal].status === 'achieved' || (ws.length > 0 && ws.every(({ w }) => fraction(w, m.value(w)) >= 1)) }
  const pick = Math.min(picked, Math.max(0, m.skyGoals.length - 1))
  return (
    <>
      <main className="skyapp" style={m.skyGoals.length ? undefined : ({ '--gx': 'var(--g1)' } as CSSProperties)} ref={main} onScrollCapture={(e) => { const x = e.target as HTMLElement; if (x.matches('.layer:not(.off)')) slide(x.scrollTop) }}>
        <TurningSky m={m} sky={sky} view={view === 'today' ? 'day' : view} picked={pick} ahead={view === 'life' ? ahead : 0} done={reachedGoal}
          label={view === 'life' ? `${plural(m.skyGoals.length, 'constellation')} around the North Star, one for each lifetime goal.` : `Star trails turning around the North Star, one for each daily step: ${sky.stars.map((s) => `${s.lead.action}, ${plural(s.days, 'day')}`).join('; ') || 'none yet'}.`} />
        <Today m={m} sky={sky} off={view !== 'today'} onGoal={setPicked} />
        <Year m={m} off={view !== 'year'} />
        <Life m={m} off={view !== 'life'} picked={pick} pick={setPicked} ahead={ahead} setAhead={setAhead} sky={sky} wigs={wigsOf(pick)} />
      </main>
      <Nav />
    </>
  )
}

function Today({ m, sky, off, onGoal }: { m: Model; sky: SkyLayout; off: boolean; onGoal: (g: number) => void }) {
  const nav = useNavigate(), hero = useRef<HTMLDivElement>(null)
  const [flights, setFlights] = useState<Flight[]>([]), [said, setSaid] = useState(''), [resting, setResting] = useState(false)
  const rests = m.todaySteps.filter((s) => s.log.get(m.today) === 'skipped'), steps = m.todaySteps.filter((s) => s.log.get(m.today) !== 'skipped')
  const goalOf = (wig: string | null) => { const a = wig && m.areaOfWig.get(wig), w = a && m.wigOf.get(a.id); return w ? m.skyGoals.findIndex((g) => g.id === m.goalOf(w)) : -1 }
  const pieces = steps.map((s) => ({ id: s.lead.id, on: s.log.has(m.today), goal: goalOf(s.lead.wig_id) }))
  const n = pieces.filter((p) => p.on).length, left = steps.length - n, all = steps.length > 0 && !left
  useEffect(() => { if (all) hero.current?.nextElementSibling?.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }, [all])
  const light = (i: number, result: Result, from: HTMLElement) => {
    const s = steps[i], svg = hero.current?.querySelector('svg')
    if (svg && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const f = flight(from.getBoundingClientRect(), svg.getBoundingClientRect(), i, steps.length); setFlights((x) => [...x, f]) }
    act.setCheckin(s.lead, m.today, result)
    const g = pieces[i].goal, add = s.lead.wig_id && (result === 'full' ? s.lead.increment : s.lead.floor_increment)
    if (g >= 0) onGoal(g)
    setSaid(`Lit a star in “${g >= 0 ? m.skyGoals[g].text : s.area}”.${add ? ' Your goal moved too.' : ''}`)
  }
  const undo = (i: number) => { act.setCheckin(steps[i].lead, m.today, null); setSaid('Undone. Nothing lost.') }
  const at = new Map(sky.stars.map((s) => { const a = ((s.angle - s.days) * Math.PI) / 180; return [s.lead.id, [195 + s.yearR * Math.cos(a), 308 + s.yearR * Math.sin(a)] as [number, number]] }))
  const missed = [...m.missed].sort((a, b) => b.run - a.run).slice(0, 1)
  const paused = m.mySteps.filter((s) => s.lead.status === 'active' && isPaused(s.lead, m.today))
  const soon = m.mySteps.filter((s) => s.lead.status === 'active' && s.lead.start_date > m.today)
  const canRest = steps.filter((s) => s.a && !s.log.has(m.today) && restLeft(s.log, m.today) > 0)
  const review = m.live && reviewDue(m.today, m.settings?.review_day ?? 0, m.reviews.filter((r) => r.owner_id === m.me).map((r) => r.date)) && m.mySteps.some((s) => s.lead.start_date < m.today)
  const j = m.journey
  const head = !steps.length ? (rests.length ? 'Resting today.' : 'Nothing planned today.') : all ? 'You’re in the 1%.' : n ? `${left} more to get in` : 'Get in the 1%.'
  const line = !steps.length ? (rests.length ? 'A planned rest is not a miss.' : soon.length ? `Your steps start ${soon[0].lead.start_date === addDays(m.today, 1) ? 'tomorrow' : shortDate(soon[0].lead.start_date)}. Rest well.` : m.live ? 'Enjoy the free day.' : 'Your daily steps will show up here.')
    : all ? 'Better than yesterday’s you, that is.' : said || (n ? 'Each step lights a piece of today’s 1%.' : 'Start with one. It lights a piece of the sky.')
  return (
    <section className={'layer today' + (off ? ' off' : '')} inert={off} aria-label="Today">
      <div className="hero" ref={hero}><OnePercent steps={pieces} goals={m.skyGoals} to={(id) => at.get(id)} label={`Today’s 1%: ${n} of ${plural(steps.length, 'step')} lit.`} /></div>
      <div className="panel"><div className="panel-in" style={{ gap: 0 }}>
        <span className="sr">{longDate(m.today)}</span>
        <h1>{head}</h1><p role="status" style={{ margin: '6px 0 8px', minHeight: 23, fontWeight: 500 }}>{line}</p>
        <SyncNote />
        {all && <Link className="go" to="/year" style={{ margin: '6px 0 12px' }}>Put today in the sky</Link>}
        {missed.map((x) => <Link key={x.lead.id} to={`/missed/${x.lead.id}`} className="card" style={{ flexDirection: 'row', alignItems: 'center', margin: '4px 0 8px' }}><span className="grow s14">{x.run === 1 ? <><b>Yesterday slipped by</b> for “{x.lead.action}”. Just the 2-minute version today?</> : <><b>Let’s make it easier, not harder.</b> “{x.lead.action}” hasn’t fit your days lately.</>}</span><Icon d={I.next} /></Link>)}
        {steps.map((s, i) => {
          const r = s.log.get(m.today), text = recipe(s.lead)
          return <div key={s.lead.id} className="task">
            <button className="ck" aria-pressed={!!r} aria-label={`${r ? 'Undo' : 'Mark done'}: ${text}`} onClick={(e) => (r ? undo(i) : light(i, 'full', e.currentTarget))}><Star size={34} color={colour(pieces[i].goal)} /></button>
            <div style={r ? { gridColumn: '2/4' } : undefined}><div className="t1">{text}</div><div className="t2">{r ? (r === 'floor' ? '2-minute version, shines the same' : 'Lit') : s.lead.kind === 'reflect' ? <button className="link" style={{ minHeight: 28 }} onClick={() => nav('/journey')}>Open it</button> : s.lead.floor && `2 min: ${s.lead.floor}`}</div></div>
            {!r && s.lead.floor && <button className="two" aria-label={`2-minute version: ${s.lead.floor}`} onClick={(e) => light(i, 'floor', e.currentTarget)}>2 min</button>}
          </div>
        })}
        {rests.map((s) => <div key={s.lead.id} className="row s14" style={{ minHeight: 44 }}><span className="grow">Resting from “{s.lead.action}”.</span><button className="link" onClick={() => { act.setCheckin(s.lead, m.today, null); setSaid('') }}>Undo</button></div>)}
        {canRest.length > 0 && <><button className="link" aria-expanded={resting} onClick={() => setResting(!resting)}>Need a rest day?</button>
          {resting && <div className="card" style={{ marginBottom: 8 }}><p className="s14 soft">One planned rest a week for each step. It’s not a miss.</p><div className="row wrap">{canRest.map((s) => <button key={s.lead.id} className="mini" onClick={() => { act.setCheckin(s.lead, m.today, 'skipped'); setSaid('Rest day planned. It’s not a miss.') }}>Rest from “{s.lead.action}”</button>)}</div></div>}</>}
        <div className="stack" style={{ marginTop: 8 }}>
          {review && <Link to="/review" className="card"><b>Weekly check-in</b><span className="s14 soft">Five minutes: look at your goals, name one win, adjust one step.</span></Link>}
          {j && !j.committed_at && <Link to={j.pace === 'small' && !m.live ? '/small' : '/journey'} className="card"><b>{j.pace === 'small' ? (m.live ? 'Finish designing your year' : 'Pick your first small step') : 'Design your year'}</b><span className="s14 soft">{j.pace === 'small' ? (m.live ? 'The full journey is there when you’re ready.' : 'It takes about ten minutes.') : `${m.daysDone.length} of 7 stages done`}</span></Link>}
          {paused.map((s) => { const p = s.lead.pauses.find((x) => m.today >= x.from && m.today <= x.to)!; return <div key={s.lead.id} className="row s14"><span className="grow">“{s.lead.action}” is paused until {longDate(addDays(p.to, 1))}.</span><button className="link" onClick={() => act.resume(s.lead, m.today)}>Start again</button></div> })}
        </div>
      </div></div>
      {flights.map((f) => <ShootingStar key={f.key} f={f} end={() => setFlights((x) => x.filter((y) => y.key !== f.key))} />)}
    </section>
  )
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const howFar = (w: Wig, v: number) => (fraction(w, v) >= 1 ? 'Reached' : w.lag_type === 'yesno' ? 'Not yet' : outOf(v, w.to_value, w.unit).join(' of '))
function Year({ m, off }: { m: Model; off: boolean }) {
  const [show, setShow] = useState<'all' | 'mine' | 'ours'>('all')
  const votes = votesOf(m.yearData).length
  const areas = m.activeAreas.filter((a) => show === 'all' || (show === 'ours' ? a.sharing === 'ours' : m.isMine(a) && a.sharing !== 'ours'))
  const waiting = m.skyGoals.filter((g) => !m.myAreas.some((a) => { const w = m.wigOf.get(a.id); return w && m.goalOf(w) === g.id }))
  return (
    <section className={'layer' + (off ? ' off' : '')} inert={off} aria-label="This year">
      <div className="frame"><header><h1>The sky turns with you</h1><p>Each day you show up, a star moves one degree.</p></header></div>
      <div className="panel"><div className="panel-in">
        <h2>Every goal you reach stays lit.</h2>
        <SyncNote />
        {m.coupleMode && m.partnerId && <Seg label="Show goals" value={show} set={setShow} options={[['mine', 'Mine'], ['ours', 'Ours'], ['all', 'All']]} />}
        <div className="aims">{areas.map((a) => {
          const w = m.wigOf.get(a.id), theirs = !m.canEdit(a)
          if (!w) return theirs ? null : <Link key={a.id} to={`/goal/${a.id}`}><Star color="var(--gx)" /><span>{a.name}</span><b>Add a goal</b></Link>
          const v = m.value(w), p = pace(w, v, m.today), goal = theirs ? -1 : m.skyGoals.findIndex((g) => g.id === m.goalOf(w))
          const logs = (m.leadsOf.get(w.id) ?? []).filter((l) => l.status === 'active').map((l) => ({ l, log: m.log(l.id, m.doesIt(l, m.me) ? m.me : l.assignee ?? a.owner_id) }))
          const now = addScores(logs.map((s) => last30(s.l, s.log, m.today))), was = addScores(logs.map((s) => previous30(s.l, s.log, m.today)))
          return <Link key={a.id} to={`/area/${a.id}`}><Star color={colour(goal)} /><span>{w.title}{theirs ? ` · ${m.partnerName}` : ''}</span><b>{howFar(w, v)}</b>
            <Bar size="thin" value={fraction(w, v)} tick={w.lag_type === 'yesno' ? undefined : p.expected} />
            <small>{[w.lag_type !== 'yesno' && p.label !== 'Reached' && p.label, now.total && `${now.done} of ${now.total} steps in 30 days${was.total ? `, before that ${was.done} of ${was.total}` : ''}`].filter(Boolean).join(' · ') || 'Just starting'}</small></Link>
        })}
          {show !== 'ours' && waiting.map((g) => <Link key={g.id} to="/life"><Star color="var(--gx)" /><span>{g.text}</span><b>waits for its year</b></Link>)}</div>
        {!m.activeAreas.length && <><p>Your goals will show up here as you design your year.</p><Link className="go" to={m.journey?.pace === 'small' ? '/small' : '/journey'}>{m.journey?.pace === 'small' ? 'Pick an area' : 'Go to my journey'}</Link></>}
        {m.live && <Link className="link" to="/areas">Add or change areas</Link>}
        {votes > 0 && <div className="card"><div className="row" style={{ alignItems: 'baseline' }}><span className="big">{num(votes)}</span><b>{votes === 1 ? 'vote' : 'votes'} cast</b></div><p className="s14 soft">Every step is a vote for who you want to become. A missed day takes nothing away.</p></div>}
        {votes > 0 && <Recap m={m} />}
        <Kept m={m} />
        <p className="s13">The mark on each bar is where you’d be today at a steady pace. You’re only ever compared with your own past.</p>
      </div></div>
    </section>
  )
}

function Life({ m, off, picked, pick, ahead, setAhead, sky, wigs }: { m: Model; off: boolean; picked: number; pick: (g: number) => void; ahead: 0 | 1 | 2; setAhead: (a: 0 | 1 | 2) => void; sky: SkyLayout; wigs: { a: Model['myAreas'][number]; w: Wig }[] }) {
  const g = m.skyGoals[picked], star = m.plan?.vision || m.couple?.shared_vision
  const steps = g ? m.todaySteps.filter((s) => s.a && wigs.some((x) => x.a.id === s.a!.id)) : [], done = steps.filter((s) => ['full', 'floor'].includes(s.log.get(m.today) ?? '')).length
  return (
    <section className={'layer' + (off ? ' off' : '')} inert={off} aria-label="Life">
      <div className="frame"><header><h1>Where every 1% goes</h1><p>{star ? `North Star: “${star}”` : 'Your North Star holds still while the sky turns.'}</p></header>
        {m.skyGoals.map((x, i) => { const { at, top, row } = sky.spots[i], w = row > 2 ? 122 : 156, y = top ? 118 : 352; return <button key={x.id} className={'pick ' + (top ? 'up' : 'down')} aria-pressed={i === picked} onClick={() => pick(i)} style={{ left: `${((at[0] - w / 2) / 390) * 100}%`, width: `${(w / 390) * 100}%`, top: `${(y / 514) * 100}%`, height: `${((top ? 134 : 150) / 514) * 100}%` }}><span>{x.text}</span></button> })}</div>
      <div className="panel"><div className="panel-in">
        {!g ? <><p>Your lifetime goals become constellations here.</p><Link className="go" to="/journey">Go to my journey</Link></> : <>
          <div aria-live="polite" style={{ minHeight: 128 }}>{ahead === 0 ? <dl className="facts">
            <dt>For life</dt><dd><h2>{g.text}</h2></dd>
            <dt>This year</dt><dd>{wigs.length ? wigs.map(({ a, w }) => <div key={a.id}><Link to={`/area/${a.id}`}><b>{w.title}</b></Link><br />{howFar(w, m.value(w))}</div>) : g.status === 'resting' ? 'Resting. It can wait for its year.' : <><b>Nothing planned yet</b><br />It can wait for its year.</>}</dd>
            <dt>Today’s 1%</dt><dd>{steps.length ? <><b>{steps.map((s) => <div key={s.lead.id}>{cap(s.lead.action)}</div>)}</b>{done} of {steps.length} done today</> : wigs.length ? 'No step today' : 'Add one whenever you’re ready'}</dd>
          </dl> : <><h2 style={{ fontSize: 20 }}>{ahead === 1 ? 'Five years of goals, still lit' : 'Look what you lit'}</h2><p style={{ marginTop: 8 }}>{ahead === 1 ? 'The goals you reached stay in your sky, and new ones join them.' : 'Every goal you reached, all in one sky.'} A picture, not a promise.</p></>}</div>
          <Seg label="Look ahead" value={String(ahead) as '0' | '1' | '2'} set={(v) => setAhead(Number(v) as 0 | 1 | 2)} options={[['0', 'Now'], ['1', 'In 5 years'], ['2', 'At 80']]} />
        </>}
        <Alignment m={m} />
        <Balance m={m} />
      </div></div>
    </section>
  )
}
