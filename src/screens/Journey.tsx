// "Design your year": the 7-day reflective journey (5.1), and the short "Start small" path.
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import * as act from '../data/actions'
import { useModel, type Model } from '../data/model'
import { del, patch, put } from '../data/store'
import { recipe, wigLine } from '../lib/format'
import { DEFAULT_AREAS, exampleFor, JOURNEY, METHODS } from '../lib/templates'
import type { Area, LifetimeGoal, Method } from '../lib/types'
import { Chip, Example, Field, I, Icon, Page, SyncNote, toast } from '../ui/kit'

import { GoalForm, IfThenForm, jointReady, StepForm } from './Editors'
import { InviteCard } from './Us'

const HOME = { to: '/journey', label: 'Design your year' }
const nextDay = (m: Model) => [1, 2, 3, 4, 5, 6, 7].find((d) => !m.daysDone.includes(d)) ?? 8
/** Days are meant to settle overnight. The next one can be opened early, but we suggest waiting. */
const doneToday = (m: Model) => Object.values(m.journey?.days_done ?? {}).includes(m.today)

export function JourneyHome() {
  const m = useModel()
  const nav = useNavigate()
  if (!m.journey) return <Navigate to="/" replace />
  const next = nextDay(m), wait = doneToday(m) && next <= 7, j = m.journey
  const ticked = m.reflect && m.log(m.reflect.id, m.me).get(m.today)
  return (
    <Page title="Design your year" nav>
      <h1>Design your year</h1>
      <SyncNote />
      {j.pace === 'small' && next <= 7 && <div className="card mint">
        <p className="s14">You started small. The full journey is here whenever you'd like more depth. What you already have stays.</p>
        <button className="btn small" onClick={() => { patch('journeys', j.id, { pace: 'deep', started_on: m.today }); act.startReflecting(j.reflect_anchor, j.reflect_time, m.today) }}>Start the 7-day journey</button>
      </div>}
      {m.reflect?.status === 'active' && next <= 7 && <div className="card">
        <div className="row">
          <div className="grow"><div className="lbl">Today's tiny step</div><div className="s15 b">{recipe(m.reflect)}</div></div>
          <span className={'node ' + (ticked ? 'done' : '')} role="img" aria-label={ticked ? 'Done today' : 'Not done yet today'}><Icon d={I.check} size={16} width={3} /></span>
        </div>
        {!ticked && next > 1 && <button className="mini" style={{ alignSelf: 'flex-start' }} onClick={() => { act.tickReflection(m.today, 'floor'); nav(`/journey/${next - 1}`) }}>2-minute version: read your last answers and add a line</button>}
      </div>}
      <div className="card" style={{ gap: 0 }}>
        {JOURNEY.map((d, i) => {
          const day = i + 1, done = m.daysDone.includes(day), now = day === next && !wait
          const inner = <><span className="rail"><span className={'node ' + (done ? 'done' : now ? 'today' : '')}>{done ? <Icon d={I.check} size={16} width={3} /> : day}</span><i /></span>
            <span className="grow" style={{ padding: '3px 0 12px' }}><span className="b s15" style={{ display: 'block' }}>Day {day} · {d.name}</span><span className="s13 quiet">{done ? 'Done. Open to re-read or change.' : day === next && wait ? 'Opens tomorrow morning' : j.parked.includes(day) ? 'You’re sleeping on this one' : `${d.sub} · about ${d.minutes} min`}</span></span>
            {now && <span className="tag on" style={{ alignSelf: 'flex-start', marginTop: 5 }}>Today</span>}</>
          return done || day === next ? <Link key={day} to={`/journey/${day}`} className={'stage' + (done ? ' done' : '')}>{inner}</Link> : <div key={day} className="stage">{inner}</div>
        })}
      </div>
      {m.coupleMode && !m.partnerId && <InviteCard m={m} />}
      {next > 7 ? <Link className="btn" style={{ flex: 'none' }} to="/progress">See my dashboard</Link>
        : wait ? <><p className="center soft s15">Done for today. Ideas often come overnight, so Day {next} is best kept for tomorrow.</p><Link className="btn alt" style={{ flex: 'none' }} to={`/journey/${next}`}>Open Day {next} anyway</Link></>
        : <Link className="btn" style={{ flex: 'none' }} to={`/journey/${next}`}>{j.parked.includes(next) ? 'Back to' : 'Start'} Day {next} · {JOURNEY[next - 1].name}</Link>}
    </Page>
  )
}

function Shell({ day, title, children, save, m, ready = true, why, saveLabel }: { day: number; title: string; children: React.ReactNode; save?: () => void; m: Model; ready?: boolean; why?: string; saveLabel?: string }) {
  const nav = useNavigate()
  const [err, setErr] = useState(false)
  const done = m.daysDone.includes(day)
  return (
    <Page title={`Day ${day} · ${JOURNEY[day - 1].name}`} back={HOME}>
      <div className="row between"><span className="lbl">Day {day} · {JOURNEY[day - 1].name}</span><span className="s13 quiet">Take your time</span></div>
      <h1 style={{ fontSize: 26 }}>{title}</h1>
      {children}
      {err && !ready && <p role="alert" className="s14">{why}</p>}
      <div className="row push" style={{ paddingTop: 8 }}>
        {!done && <button className="btn alt" onClick={() => { act.sleepOn(day, m.today); toast('Saved. It’s here when you come back.'); nav('/journey') }}>Sleep on it</button>}
        <button className="btn" onClick={() => {
          if (!ready) return setErr(true)
          if (save) return save()
          act.finishDay(day, m.today)
          nav('/journey')
        }}>{saveLabel ?? (done ? 'Save changes' : `Finish Day ${day}`)}</button>
      </div>
    </Page>
  )
}
const Said = ({ title, lines, day }: { title: string; lines: string[]; day: number }) => lines.some((l) => l.trim()) ? (
  <div className="card"><div className="lbl">{title}</div>{lines.filter((l) => l.trim()).map((l, i) => <p key={i} className="s14 soft" style={{ whiteSpace: 'pre-wrap' }}>"{l}"</p>)}<Link className="link" to={`/journey/${day}`}>Change these answers</Link></div>
) : null

export function JourneyDay() {
  const { day, id } = useParams()
  const m = useModel()
  const n = Number(day)
  if (!m.journey) return <Navigate to="/" replace />
  if (n > nextDay(m) || !(n >= 1 && n <= 7)) return <Navigate to="/journey" replace />
  if (id) {
    const area = m.myAreas.find((a) => a.id === id)
    if (!area) return <Navigate to={`/journey/${n}`} replace />
    return n === 4 ? <Identity m={m} area={area} /> : n === 5 ? <GoalPage m={m} area={area} /> : <StepPage m={m} area={area} />
  }
  return n === 1 ? <Day1 m={m} /> : n === 2 ? <Day2 m={m} /> : n === 3 ? <Day3 m={m} /> : n === 4 ? <Day4 m={m} /> : n === 5 ? <Day5 m={m} /> : n === 6 ? <Day6 m={m} /> : <Day7 m={m} />
}

function answersOf(m: Model) {
  const d = m.lifeDesign
  return d ? METHODS[d.method].prompts.map((_, i) => d.answers[`${d.method}.${i}`] ?? '') : []
}

function Day1({ m }: { m: Model }) {
  const nav = useNavigate()
  const d = m.lifeDesign ?? { id: m.me, method: 'eighty' as Method, answers: {} }
  const [i, setI] = useState(0)
  const ps = METHODS[d.method].prompts, p = ps[i], key = `${d.method}.${i}`, last = i === ps.length - 1
  const written = answersOf(m).some((a) => a.trim())
  return (
    <Shell m={m} day={1} title="What do you want your life to add up to?" ready={!last || written} why="Write a few words for at least one question, or sleep on it."
      saveLabel={last ? undefined : 'Next question'} save={last ? undefined : () => { setI(i + 1); window.scrollTo(0, 0) }}>
      {i === 0 && <>
        <p className="s15 soft">Pick one way to think it through. Write freely, nobody else reads this. You can change it any time.</p>
        <div className="stack tight">{(Object.keys(METHODS) as Method[]).map((k) => <button key={k} className="opt" aria-pressed={d.method === k} onClick={() => put('life_designs', { ...d, method: k })}><span className="b s15">{METHODS[k].name}</span><span className="s13 soft">{METHODS[k].about}</span></button>)}</div>
      </>}
      <div className="row between"><span className="s13 quiet">Question {i + 1} of {ps.length}</span>{i > 0 && <button className="link" onClick={() => setI(i - 1)}>Previous question</button>}</div>
      <Field key={key} label={p.q} rows={6} value={d.answers[key] ?? ''} set={(v) => put('life_designs', { ...d, answers: { ...d.answers, [key]: v } })} placeholder="Take your time…" maxLength={8000} />
      <Example key={'x' + key}>{p.ex}</Example>
      {!m.daysDone.includes(1) && i === 0 && <button className="link" onClick={() => { act.finishDay(1, m.today); nav('/journey') }}>Skip this exercise for now</button>}
    </Shell>
  )
}

const areaNames = (m: Model) => [...new Set([...DEFAULT_AREAS, ...m.areas.map((a) => a.name)])]
function Day2({ m }: { m: Model }) {
  const at = (i: number) => m.goals.find((g) => g.position === i)
  const slots = Math.min(5, Math.max(3, ...m.goals.map((g) => g.position + 2)))
  const count = m.goals.filter((g) => g.text.trim()).length
  const set = (i: number, text: string) => {
    const g = at(i)
    put('lifetime_goals', g ? { ...g, text } : { id: act.uid(), owner_id: m.me, text, area_keys: [], status: 'active', shown_to_partner: false, ours: false, position: i })
  }
  return (
    <Shell m={m} day={2} title="Name 3 to 5 things you want your life to include" ready={count > 0} why="Name at least one lifetime goal, or sleep on it.">
      <Said title="Yesterday you wrote" lines={answersOf(m)} day={1} />
      <p className="s15 soft">They rarely change. Every yearly goal will be a step toward one of them.</p>
      {Array.from({ length: slots }, (_, i) => {
        const g = at(i)
        return <div key={i} className="stack tight">
          <Field label={`Lifetime goal ${i + 1}`} value={g?.text ?? ''} set={(v) => set(i, v)} maxLength={500} placeholder={i ? 'Another…' : 'Something you want your life to include'} onBlur={() => g && !g.text.trim() && del('lifetime_goals', g.id)} />
          {g?.text.trim() && <><span className="s13 quiet" id={'t' + i}>Which parts of life does it touch?</span><div className="row wrap" role="group" aria-labelledby={'t' + i}>{areaNames(m).map((n) => <Chip key={n} on={g.area_keys.includes(n)} onClick={() => patch('lifetime_goals', g.id, { area_keys: g.area_keys.includes(n) ? g.area_keys.filter((x) => x !== n) : [...g.area_keys, n] })}>{n}</Chip>)}</div></>}
        </div>
      })}
      <Example>Raise a family in a home that feels calm and secure · Stay strong and active into my 80s · Build a business of my own · See the world and cook the food we find</Example>
    </Shell>
  )
}

function Matches({ m }: { m: Model }) {
  const mine = m.goals, theirs = m.partnerGoals, shown = mine.some((g) => g.shown_to_partner)
  const both = areaNames(m).filter((n) => mine.some((g) => g.area_keys.includes(n)) && theirs.some((g) => g.area_keys.includes(n)))
  const list = (gs: LifetimeGoal[]) => <ul style={{ margin: 0, paddingLeft: 18 }} className="s14">{gs.map((g) => <li key={g.id}>{g.text}{g.ours && <span className="tag on" style={{ marginLeft: 6 }}>ours too</span>}</li>)}</ul>
  return (
    <div className="card">
      <h2>Look for matches together</h2>
      {!shown ? <><p className="s14 soft">Best done side by side. Your lifetime goals are private until you choose to show them. Your life-vision answers always stay private.</p><button className="btn small" onClick={() => act.markShown(true)}>Show {m.partnerName} my lifetime goals</button></> : <>
        <div className="b s14">{m.partnerName}</div>
        {theirs.length ? list(theirs) : <p className="s14 soft">{m.partnerName} hasn't shown their lifetime goals yet. You can carry on and come back.</p>}
        <div className="b s14" id="mine">Yours. Tap any you share:</div>
        <div className="row wrap" role="group" aria-labelledby="mine">{mine.map((g) => <Chip key={g.id} on={g.ours} onClick={() => patch('lifetime_goals', g.id, { ours: !g.ours })}>{g.text}</Chip>)}</div>
        {both.length > 0 && <p className="s14" style={{ color: 'var(--deep)' }}>You both have goals in {both.join(' and ')}. A place to start?</p>}
        <button className="link" onClick={() => act.markShown(false)}>Stop showing mine</button>
      </>}
    </div>
  )
}
function Day3({ m }: { m: Model }) {
  const plan = m.plan ?? { id: `${m.me}:${m.year}`, owner_id: m.me, year: m.year, vision: '', why: '' }
  return (
    <Shell m={m} day={3} title={`What would ${m.year} need to be, to move you toward those goals?`} ready={!!plan.vision.trim() || !!m.couple?.shared_vision.trim()} why="Write one sentence for the year, or sleep on it.">
      <Said title="Your lifetime goals" lines={m.goals.map((g) => g.text)} day={2} />
      {m.partnerId ? <Matches m={m} /> : m.coupleMode && <InviteCard m={m} />}
      {m.couple && <Field label="Our year in a sentence, written together" rows={2} maxLength={2000} value={m.couple.shared_vision} set={(shared_vision) => patch('couples', m.couple!.id, { shared_vision })} placeholder="This year we want to…" hint={`You and ${m.partnerName} both see and edit this.`} />}
      <Field label="My year in a sentence" rows={3} value={plan.vision} set={(vision) => put('plans', { ...plan, vision })} placeholder="Take your time…" />
      <Field label="Why this matters (optional)" rows={2} value={plan.why} set={(why) => put('plans', { ...plan, why })} placeholder="So that…" />
      <Example>Calm about money, strong in my body, more present at home.</Example>
    </Shell>
  )
}

function AreaPicker({ m, single }: { m: Model; single?: (a: Area) => void }) {
  const [name, setName] = useState('')
  // The six default areas appear on the first visit, except those already shared by the partner.
  useEffect(() => {
    if (m.areas.some((a) => a.owner_id === m.me)) return
    const taken = m.areas.map((a) => a.name)
    put('areas', ...DEFAULT_AREAS.filter((n) => !taken.includes(n)).map((n, position) => ({ id: `${m.me}:${m.year}:${n}`, owner_id: m.me, year: m.year, name: n, identity: '', sharing: 'private' as const, active: false, position })))
  }, [m.areas.length])
  const active = m.areas.filter((a) => a.active && m.canEdit(a)).length
  const add = () => {
    const n = name.trim()
    if (n && !m.areas.some((a) => a.name.toLowerCase() === n.toLowerCase())) put('areas', { id: act.uid(), owner_id: m.me, year: m.year, name: n, identity: '', sharing: 'private', active: active < 7, position: m.areas.length })
    setName('')
  }
  return <>
    <div className="stack tight">{m.areas.filter(m.canEdit).map((a) => {
      const r = m.ratings.get(a.id)?.at(-1)?.rating, mine = m.isMine(a)
      if (single) return <button key={a.id} className="opt" onClick={() => single(a)}><span className="b">{a.name}</span></button>
      return <div key={a.id} className="card" style={{ flexDirection: 'row', alignItems: 'center', padding: '6px 10px' }}>
        <button className={'chip grow' + (a.active ? ' on' : '')} style={{ textAlign: 'left' }} aria-pressed={a.active} disabled={!mine || (!a.active && active >= 7)} onClick={() => patch('areas', a.id, { active: !a.active })}>{a.name}{!mine && <span className="tag" style={{ marginLeft: 8 }}>Ours</span>}</button>
        <button className="stepper" aria-label={`Lower ${a.name} rating`} disabled={r === 1} onClick={() => act.rate(a, r ? r - 1 : 5, m.today)}>−</button>
        <span style={{ width: 28, textAlign: 'center', fontWeight: 700 }} aria-label={`${a.name}: ${r ? `${r} out of 10` : 'not rated'}`}>{r ?? '–'}</span>
        <button className="stepper" aria-label={`Raise ${a.name} rating`} disabled={r === 10} onClick={() => act.rate(a, r ? r + 1 : 5, m.today)}>+</button>
      </div>
    })}</div>
    <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); add() }}><div className="grow"><Field label="Add your own" value={name} set={setName} maxLength={60} placeholder="e.g. Home" /></div><button className="btn alt small" disabled={!name.trim()}>Add</button></form>
  </>
}
const byRating = (m: Model) => [...m.myAreas].sort((a, b) => (m.ratings.get(a.id)?.at(-1)?.rating ?? 11) - (m.ratings.get(b.id)?.at(-1)?.rating ?? 11))

function Day4({ m }: { m: Model }) {
  const nav = useNavigate()
  const low = byRating(m)[0], lowR = low && m.ratings.get(low.id)?.at(-1)?.rating
  const unrated = m.myAreas.filter((a) => !m.ratings.get(a.id))
  return (
    <Shell m={m} day={4} title="Which parts of life will you focus on?" ready={m.myAreas.length > 0 && !unrated.length} saveLabel="Next: who you want to be" save={() => nav(`/journey/4/${byRating(m)[0].id}`)}
      why={m.myAreas.length ? `Rate ${unrated.map((a) => a.name).join(', ')} too, so your chart is complete.` : 'Tap at least one area to focus on.'}>
      <p className="s15 soft">Tap up to 7 to focus on. Rate each one honestly from 1 to 10, also the ones you leave out. This is the start of your life-balance chart.</p>
      <AreaPicker m={m} />
      {lowR && <p className="s14 b" style={{ color: 'var(--deep)' }}>{low.name} is your {lowR} out of 10. Start there tomorrow?</p>}
    </Shell>
  )
}
function Identity({ m, area }: { m: Model; area: Area }) {
  const nav = useNavigate()
  const order = byRating(m), i = order.findIndex((a) => a.id === area.id), next = order[i + 1]
  const ex = exampleFor(area.name)
  return (
    <Page title="Who you want to be" back={{ to: '/journey/4', label: 'Areas' }}>
      <span className="lbl">{area.name} · {i + 1} of {order.length}</span>
      <h1 style={{ fontSize: 26 }}>Who do you want to become here?</h1>
      <p className="s15 soft">Every small action is a vote for this person.</p>
      <Field key={area.id} label={`In ${area.name.toLowerCase()}, I am…`} value={area.identity} set={(identity) => patch('areas', area.id, { identity })} maxLength={500} placeholder={area.sharing === 'ours' ? 'We are…' : 'I am someone who…'} />
      <Example key={'x' + area.id} use={() => patch('areas', area.id, { identity: area.sharing === 'ours' ? ex.we : ex.identity })}>{area.sharing === 'ours' ? ex.we : ex.identity}.</Example>
      {m.coupleMode && m.isMine(area) && <Sharing m={m} area={area} />}
      <div className="row push"><button className="btn" onClick={() => {
        if (next) return nav(`/journey/4/${next.id}`)
        act.finishDay(4, m.today)
        nav('/journey')
      }}>{next ? `Next: ${next.name}` : m.daysDone.includes(4) ? 'Save changes' : 'Finish Day 4'}</button></div>
    </Page>
  )
}
export function Sharing({ m, area }: { m: Model; area: Area }) {
  const text = { private: `Only you see this area.`, cheer: `${m.partnerName} sees the goal and your check-ins, and can cheer.`, ours: `A joint goal. You both see it, edit it and move it.` }[area.sharing]
  return <div className="card"><div className="b s14" id="sh">Who is this area for?</div><div className="row wrap" role="group" aria-labelledby="sh">{([['private', 'Only me'], ['cheer', 'Mine, partner can cheer'], ['ours', 'Ours, together']] as const).map(([k, t]) => <Chip key={k} on={area.sharing === k} onClick={() => patch('areas', area.id, { sharing: k })}>{t}</Chip>)}</div><p className="s13 soft">{text}</p></div>
}

const Tick = ({ on }: { on: boolean }) => <span className={'node' + (on ? ' done' : '')}>{on ? <Icon d={I.check} size={16} width={3} /> : ''}</span>
function AreaRows({ m, day }: { m: Model; day: 5 | 6 }) {
  return <div className="stack tight">{byRating(m).map((a) => {
    const w = m.wigOf.get(a.id), steps = (w && m.leadsOf.get(w.id)) ?? []
    if (day === 6 && !w) return null
    const r = m.ratings.get(a.id)?.at(-1)?.rating
    return <Link key={a.id} to={`/journey/${day}/${a.id}`} className="card" style={{ flexDirection: 'row', alignItems: 'center' }}><Tick on={day === 5 ? !!w : steps.length > 0} />
      <span className="grow"><span className="b" style={{ display: 'block' }}>{a.name} {r && <span className="quiet s13" style={{ fontWeight: 400 }}>· {r} out of 10</span>}</span><span className="s14 soft">{day === 5 ? (w ? wigLine(w) : 'Add a goal') : steps.length ? steps.map(recipe).join(' · ') : 'Add a daily step'}</span></span><Icon d={I.next} /></Link>
  })}</div>
}
function Day5({ m }: { m: Model }) {
  const loose = m.goals.filter((g) => g.status === 'active' && !m.myAreas.some((a) => { const w = m.wigOf.get(a.id); return w && m.goalOf(w) === g.id }))
  const any = m.myAreas.some((a) => m.wigOf.get(a.id))
  return (
    <Shell m={m} day={5} title="One goal per area, the one that matters most" ready={any} why="Set a goal for at least one area, or sleep on it.">
      <Said title="Your year in a sentence" lines={[m.couple?.shared_vision ?? '', m.plan?.vision ?? '']} day={3} />
      <p className="s15 soft">Write each as "from X to Y by when", so your bar has a real start, target and date. Areas are in order of your rating, lowest first. You don't need to fill them all.</p>
      <AreaRows m={m} day={5} />
      {any && loose.map((g) => <Gap key={g.id} goal={g} />)}
    </Shell>
  )
}
export const Gap = ({ goal }: { goal: LifetimeGoal }) => <div className="card sand"><p className="s14">"{goal.text}" has no yearly goal yet. Add one, or let it rest this year.</p><button className="link" style={{ minHeight: 32 }} onClick={() => patch('lifetime_goals', goal.id, { status: 'resting' })}>Let it rest this year</button></div>
function GoalPage({ m, area }: { m: Model; area: Area }) {
  const nav = useNavigate()
  return <Page title={`${area.name} goal`} back={{ to: '/journey/5', label: 'Yearly goals' }}><span className="lbl">{area.name}</span><h1 style={{ fontSize: 26 }}>The one goal that matters most this year</h1>{area.identity && <p className="soft s15">"{area.identity}"</p>}<GoalForm key={area.id} m={m} area={area} done={() => nav('/journey/5')} /></Page>
}
function Day6({ m }: { m: Model }) {
  const withGoal = m.myAreas.filter((a) => m.wigOf.get(a.id))
  const any = withGoal.some((a) => m.leadsOf.get(m.wigOf.get(a.id)!.id)?.length)
  const joint = withGoal.filter((a) => m.leadsOf.get(m.wigOf.get(a.id)!.id)?.length && !jointReady(m, a))
  return (
    <Shell m={m} day={6} title="What small thing, done most days, moves each goal?" ready={any && !joint.length} why={joint.length ? `${joint[0].name} is shared, so you each need a step there, or one for both.` : 'Add at least one daily step, or sleep on it.'}>
      <p className="s15 soft">Tiny is the point. A step you can do on your worst day is one you'll still be doing in December.</p>
      <AreaRows m={m} day={6} />
    </Shell>
  )
}
function StepPage({ m, area }: { m: Model; area: Area }) {
  const nav = useNavigate()
  const wig = m.wigOf.get(area.id)
  const steps = (wig && m.leadsOf.get(wig.id)) ?? []
  const [open, setOpen] = useState<string | null>(steps.length ? null : 'new')
  if (!wig) return <Navigate to="/journey/5" replace />
  const live = m.isMine(area) ? !!m.journey?.committed_at || m.journey?.pace === 'small' : !!m.journey?.committed_at
  return (
    <Page title={`${area.name} steps`} back={{ to: '/journey/6', label: 'Daily steps' }}>
      <span className="lbl">{area.name} · {wig.title}</span>
      {open ? <><h1 style={{ fontSize: 26 }}>{open === 'new' ? 'One small daily step' : 'Change this step'}</h1><StepForm key={open} m={m} area={area} wig={wig} lead={steps.find((s) => s.id === open)} live={live} done={() => setOpen(null)} /></> : <>
        <h1 style={{ fontSize: 26 }}>Your steps</h1>
        {steps.map((s) => <button key={s.id} className="opt" onClick={() => setOpen(s.id)}><span className="b s15">{recipe(s)}</span><span className="s13 soft">2-minute version: {s.floor}{area.sharing === 'ours' && ` · ${s.everyone ? 'Both' : m.nameOf(s.assignee)}`}</span></button>)}
        <button className="link" onClick={() => setOpen('new')}>Add another step</button>
        {!jointReady(m, area) && <p className="card sand s14">This goal is shared, so you each need a step, or one for both.</p>}
        <hr /><h2>Plan for a hard day</h2><p className="s14 soft">Naming it now, with a plan, makes you more likely to follow through.</p>
        <IfThenForm area={area} wig={wig} done={() => nav('/journey/6')} button="Done with this area" />
      </>}
    </Page>
  )
}

function Day7({ m }: { m: Model }) {
  const nav = useNavigate()
  const j = m.journey!
  const already = !!j.committed_at
  return (
    <Shell m={m} day={7} title="Your year, from the big picture to today" ready={!!j.commitment.trim() && !!j.because.trim()} why="Write both lines in your own words. A few words are enough."
      saveLabel={already ? 'Save changes' : 'I commit to this plan'} save={() => { if (already) return nav('/journey'); act.commit(m.today); nav('/designed') }}>
      <div className="stack tight">
        {m.goals.filter((g) => g.status === 'active').map((g) => <Line key={g.id} k="Lifetime goal" v={g.text} to="/journey/2" />)}
        {m.couple?.shared_vision && <Line k={`Our ${m.year}`} v={m.couple.shared_vision} to="/journey/3" i={8} />}
        {m.plan?.vision && <Line k={`My ${m.year}`} v={m.plan.vision} to="/journey/3" i={8} />}
        {m.myAreas.map((a) => { const w = m.wigOf.get(a.id), steps = (w && m.leadsOf.get(w.id)) ?? []; return <div key={a.id} className="stack tight">
          <Line k={a.name} v={a.identity || 'No identity line yet'} to={`/journey/4/${a.id}`} i={16} />
          {w && <Line k="Yearly goal" v={wigLine(w)} to={`/journey/5/${a.id}`} i={24} />}
          {steps.map((s) => <Line key={s.id} k={`Daily step${a.sharing === 'ours' ? ` · ${s.everyone ? 'Both' : m.nameOf(s.assignee)}` : ''}`} v={recipe(s)} to={`/journey/6/${a.id}`} i={32} />)}
        </div> })}
      </div>
      <Field label="In your own words: this year I will…" rows={3} value={j.commitment} set={(commitment) => patch('journeys', j.id, { commitment })} placeholder="This year I will…" />
      <Field label="This matters to me because…" hint="Name the reason behind the plan. We'll show it to you again on hard days." rows={3} value={j.because} set={(because) => patch('journeys', j.id, { because })} placeholder="This matters to me because…" />
    </Shell>
  )
}
const Line = ({ k, v, to, i = 0 }: { k: string; v: string; to: string; i?: number }) => <Link to={to} className="card" style={{ padding: '8px 12px', gap: 2, marginLeft: i }}><span className="lbl">{k}</span><span className="s14 b">{v}</span></Link>

export function Designed() {
  return (
    <Page title="Your year is designed">
      <span className="lbl" style={{ marginTop: 40 }}>Your year is designed</span>
      <h1 style={{ fontSize: 34 }}>You took the time. Now it's a few minutes a day.</h1>
      <p className="soft">Your reflection habit is complete. From tomorrow, Today shows your new daily steps. Missing a day is fine. If you do, we'll offer the 2-minute version the next day.</p>
      <div className="card"><div className="big" style={{ color: 'var(--green)', fontSize: 30 }}>1% a day ≈ 37× a year</div><p className="s14 soft">Small actions, done most days, compound.</p></div>
      <Link className="btn push" style={{ flex: 'none' }} to="/progress">See my dashboard</Link>
    </Page>
  )
}

/** "Start small": one area, one goal, one step, in one sitting. */
export function Small() {
  const m = useModel()
  const nav = useNavigate()
  const { id, part } = useParams()
  const area = m.areas.find((a) => a.id === id)
  if (!m.journey) return <Navigate to="/" replace />
  if (!area) return (
    <Page title="Start small" back={m.live ? '/today' : undefined}>
      <span className="lbl">Start small · 1 of 4</span><h1 style={{ fontSize: 26 }}>Where would one small step help most?</h1>
      <p className="s15 soft">Pick one part of life. The others can wait.</p>
      <AreaPicker m={m} single={(a) => { patch('areas', a.id, { active: true }); nav(`/small/${a.id}/who`) }} />
    </Page>
  )
  const wig = m.wigOf.get(area.id), ex = exampleFor(area.name)
  const r = m.ratings.get(area.id)?.at(-1)?.rating
  if (part === 'goal') return <Page title="Your goal" back={`/small/${area.id}/who`}><span className="lbl">{area.name} · 3 of 4</span><h1 style={{ fontSize: 26 }}>What would you like to reach this year?</h1><GoalForm m={m} area={area} button="Next: one daily step" done={() => nav(`/small/${area.id}/step`)} /></Page>
  if (part === 'step' && wig) return <Page title="Your step" back={`/small/${area.id}/goal`}><span className="lbl">{area.name} · 4 of 4</span><h1 style={{ fontSize: 26 }}>What small thing, done most days, moves it?</h1><StepForm m={m} area={area} wig={wig} live button="Start today" done={() => { toast('You’re set. Your first step is ready.'); nav('/today') }} /></Page>
  return (
    <Page title="Who you want to be" back="/small">
      <span className="lbl">{area.name} · 2 of 4</span><h1 style={{ fontSize: 26 }}>Who do you want to become here?</h1>
      <div className="card" style={{ flexDirection: 'row', alignItems: 'center' }}><span className="grow s15">How is it going today, from 1 to 10?</span><button className="stepper" aria-label="Lower" disabled={r === 1} onClick={() => act.rate(area, r ? r - 1 : 5, m.today)}>−</button><b style={{ width: 28, textAlign: 'center' }}>{r ?? '–'}</b><button className="stepper" aria-label="Raise" disabled={r === 10} onClick={() => act.rate(area, r ? r + 1 : 5, m.today)}>+</button></div>
      <Field label="Every small action is a vote for this person" value={area.identity} set={(identity) => patch('areas', area.id, { identity })} maxLength={500} placeholder="I am someone who…" />
      <Example use={() => patch('areas', area.id, { identity: ex.identity })}>{ex.identity}.</Example>
      {m.partnerId && m.isMine(area) && <Sharing m={m} area={area} />}
      <button className="btn push" style={{ flex: 'none' }} onClick={() => nav(`/small/${area.id}/goal`)}>Next: one goal</button>
    </Page>
  )
}
