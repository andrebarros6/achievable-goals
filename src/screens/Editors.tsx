// The goal, step and if-then forms, shared by the journey, "Start small" and the area page.
import { useState } from 'react'
import { partOf, uid } from '../data/actions'
import type { Model } from '../data/model'
import { del, put } from '../data/store'
import { addDays, DAY_NAMES } from '../lib/dates'
import { amount, num, parseNum } from '../lib/format'
import { milestones } from '../lib/rules'
import { ANCHORS, exampleFor } from '../lib/templates'
import type { Area, LagType, Lead, Wig } from '../lib/types'
import { Bar } from '../ui/charts'
import { Chip, Example, Field, Seg, useDraft } from '../ui/kit'

export function GoalForm({ m, area, done, button = 'Save goal' }: { m: Model; area: Area; done: (w: Wig) => void; button?: string }) {
  const old = m.wigOf.get(area.id)
  const tagged = m.goals.find((g) => g.area_keys.includes(area.name))
  const [f, set, clear] = useDraft(`goal:${area.id}`, {
    title: old?.title ?? '', type: (old?.lag_type ?? 'sum') as LagType, from: old ? String(old.from_value) : '', to: old ? String(old.to_value) : '',
    unit: old?.unit ?? '', deadline: old?.deadline ?? `${m.year}-12-31`, link: (old ? m.goalOf(old) : tagged?.id) ?? '',
  })
  const [err, setErr] = useState('')
  const ex = exampleFor(area.name).goal
  const yes = f.type === 'yesno'
  const from = yes ? 0 : parseNum(f.from || '0'), to = yes ? 1 : parseNum(f.to)
  const fine = from !== null && to !== null && from !== to
  const start = old?.start_date ?? m.today
  const save = () => {
    if (!f.title.trim()) return setErr('Give the goal a name.')
    if (!fine) return setErr('Fill in where you start and where you want to get to, as numbers.')
    if (f.deadline <= start) return setErr('Pick a date in the future.')
    const mine = !old || old.owner_id === m.me
    const w: Wig = {
      ...(old ?? { id: uid(), owner_id: m.me, area_id: area.id, partner_goal_id: null, start_date: m.today, obstacle: '', if_then: '', archived: false, lifetime_goal_id: null }),
      title: f.title.trim(), lag_type: f.type, from_value: from, to_value: to, unit: yes ? '' : f.unit.trim(), deadline: f.deadline,
      ...(mine ? { lifetime_goal_id: f.link || null } : { partner_goal_id: f.link || null }),
    }
    put('wigs', w)
    clear()
    done(w)
  }
  return (
    <form className="stack loose" onSubmit={(e) => { e.preventDefault(); save() }}>
      <Field label="Goal" value={f.title} set={(title) => set({ title })} placeholder="What do you want to reach?" />
      <Example use={() => set({ title: ex.title, type: ex.type, from: String(ex.from), to: String(ex.to), unit: ex.unit })}>{ex.title}, from {num(ex.from)} to {amount(ex.to, ex.unit)} by 31 December. What you already have counts.</Example>
      <div className="stack tight"><span className="label">How will you know?</span>
        <Seg label="How will you know?" value={f.type} set={(type) => set({ type })} options={[['sum', 'It adds up'], ['latest', 'Latest number'], ['yesno', 'Done or not']]} />
        <p className="s13 quiet">{{ sum: 'Each entry adds to the total, like savings or books read.', latest: 'You log where you are now, like a weight or a distance.', yesno: 'One moment when it’s reached, like a launch.' }[f.type]}</p>
      </div>
      {!yes && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8 }}>
        <Field label="From" inputMode="decimal" value={f.from} set={(from) => set({ from })} placeholder="Today" />
        <Field label="To" inputMode="decimal" value={f.to} set={(to) => set({ to })} placeholder="Target" />
        <Field label="Unit" value={f.unit} set={(unit) => set({ unit })} placeholder="€, km" maxLength={20} />
      </div>}
      <Field label="By" type="date" value={f.deadline} min={addDays(m.today, 1)} set={(deadline) => set({ deadline })} />
      {m.goals.length > 0 && <div className="stack tight"><span className="label" id="links">Which of these does this goal move?</span>
        <div className="row wrap" role="group" aria-labelledby="links">{m.goals.map((g) => <Chip key={g.id} on={f.link === g.id} onClick={() => set({ link: f.link === g.id ? '' : g.id })}>{g.text}</Chip>)}</div>
        {!old && tagged && f.link === tagged.id && <p className="s13 quiet">Picked first because you tagged it {area.name}.</p>}
      </div>}
      {fine && !yes && <div className="card" aria-label="Preview"><div className="b s14">{f.title || 'Your goal'}</div><Bar value={0} tick={0} /><div className="s13 soft">Starts at {amount(from, f.unit)}. First milestone: {amount(milestones({ from_value: from, to_value: to, lag_type: f.type } as Wig)[0], f.unit)}.</div></div>}
      {err && <p role="alert" className="s14">{err}</p>}
      <button className="btn" style={{ flex: 'none' }}>{button}</button>
    </form>
  )
}

export function StepForm({ m, area, wig, lead, done, live, growing, button = 'Save step' }: { m: Model; area: Area; wig: Wig; lead?: Lead; done: () => void; live: boolean; growing?: boolean; button?: string }) {
  const ours = area.sharing === 'ours' && m.coupleMode
  const ex = exampleFor(area.name).step
  const owner0 = !lead ? (ours ? '' : 'me') : lead.everyone ? 'both' : lead.assignee === m.me ? 'me' : 'partner'
  const [f, set, clear] = useDraft(`step:${lead?.id ?? wig.id}${growing ? ':grow' : ''}`, {
    action: lead?.action ?? '', anchor: lead?.anchor ?? '', floor: lead?.floor ?? '', time: lead?.remind_at.slice(0, 5) ?? '08:00', days: lead?.days ?? [0, 1, 2, 3, 4, 5, 6],
    add: lead?.increment?.toString() ?? '', floorAdd: lead?.floor_increment?.toString() ?? '', owner: owner0, tiny: '' as '' | 'yes' | 'no', after: '' as '' | 'yes' | 'no', clear: '' as '' | 'yes' | 'no',
  })
  const [err, setErr] = useState('')
  const checks = [
    ['tiny', 'Can you do it, or its 2-minute version, on a bad day?', 'Make the 2-minute version smaller. Even the first ten seconds of it count.'],
    ['after', 'Does it start right after something you already do daily?', 'Pick another moment above, one that happens every day without thinking.'],
    ['clear', 'Can you say yes or no to it tonight?', 'Say exactly what you’ll do, so there’s no doubt whether it’s done.'],
  ] as const
  const save = () => {
    if (!f.action.trim()) return setErr('Write what you’ll do.')
    if (!f.floor.trim()) return setErr('Add a 2-minute version. It’s what keeps you going on a bad day.')
    if (!f.days.length) return setErr('Pick at least one day.')
    if (!f.owner) return setErr('Choose who does this step.')
    if (f.owner === 'partner' && !m.partnerId) return setErr('Your partner hasn’t joined yet. Choose “Me” or “Both” for now.')
    const add = parseNum(f.add), floorAdd = parseNum(f.floorAdd)
    const base = lead ?? { id: uid(), owner_id: m.me, wig_id: wig.id, kind: 'step' as const, pauses: [], grown_at: null, grow_asked_at: null, status: live ? 'active' as const : 'draft' as const, start_date: m.today }
    put('leads', {
      ...base, action: f.action.trim(), anchor: f.anchor.trim(), floor: f.floor.trim(), remind_at: f.time, part: partOf(f.time), days: [...f.days].sort(),
      increment: wig.lag_type === 'sum' ? add || null : null, floor_increment: wig.lag_type === 'sum' ? floorAdd || null : null,
      everyone: f.owner === 'both', assignee: f.owner === 'both' ? null : f.owner === 'partner' ? m.partnerId : m.me,
      ...(growing ? { grown_at: m.today } : {}),
    })
    clear()
    done()
  }
  return (
    <form className="stack loose" onSubmit={(e) => { e.preventDefault(); save() }}>
      <Field label="What will you do?" value={f.action} set={(action) => set({ action })} placeholder="A small action" />
      {!lead && <Example use={() => set({ action: ex.action, anchor: ex.anchor, floor: ex.floor, time: ANCHORS.find((a) => a.text === ex.anchor)?.time ?? f.time, ...(wig.lag_type === 'sum' && ex.add ? { add: String(ex.add), floorAdd: String(ex.floorAdd ?? '') } : {}) })}>After {ex.anchor}, {ex.action}. On a bad day: {ex.floor}.</Example>}
      <div className="stack tight">
        <span className="label" id="anch">Right after…</span>
        <div className="row wrap" role="group" aria-labelledby="anch">{ANCHORS.map((a) => <Chip key={a.text} on={f.anchor === a.text} onClick={() => set({ anchor: a.text, time: a.time })}>{a.text}</Chip>)}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 8 }}><Field label="Or another moment" value={f.anchor} set={(anchor) => set({ anchor })} placeholder="e.g. school drop-off" /><Field label="Around" type="time" value={f.time} set={(time) => time && set({ time })} /></div>
      </div>
      <Field label="The 2-minute version" hint="For bad days. It counts just as much." value={f.floor} set={(floor) => set({ floor })} />
      <div className="stack tight"><span className="label" id="days">On</span><div className="row wrap" style={{ gap: 6 }} role="group" aria-labelledby="days">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => <button type="button" key={d} className={'chip' + (f.days.includes(d) ? ' on' : '')} style={{ padding: 0, width: 44 }} aria-pressed={f.days.includes(d)} aria-label={DAY_NAMES[d]} onClick={() => set({ days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] })}>{DAY_NAMES[d][0]}</button>)}
      </div></div>
      {wig.lag_type === 'sum' && <div className="stack tight"><span className="label">Should it move the bar by itself?</span><p className="s13 quiet">Leave empty if you'd rather add progress by hand.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><Field label={`Each time adds${wig.unit ? ` (${wig.unit})` : ''}`} inputMode="decimal" value={f.add} set={(add) => set({ add })} /><Field label="2-minute version adds" inputMode="decimal" value={f.floorAdd} set={(floorAdd) => set({ floorAdd })} /></div></div>}
      {ours && <div className="stack tight"><span className="label" id="own">Who does this step?</span><div className="row wrap" role="group" aria-labelledby="own"><Chip on={f.owner === 'me'} onClick={() => set({ owner: 'me' })}>Me</Chip><Chip on={f.owner === 'partner'} onClick={() => set({ owner: 'partner' })}>{m.partnerName}</Chip><Chip on={f.owner === 'both'} onClick={() => set({ owner: 'both' })}>Both</Chip></div></div>}
      {!lead && <div className="card"><div className="lbl">Is it tiny enough?</div>{checks.map(([k, q, tip]) => (
        <div key={k} className="stack tight"><div className="row between"><span className="s14 grow">{q}</span><div className="row" style={{ gap: 4 }}><Chip on={f[k] === 'yes'} onClick={() => set({ [k]: 'yes' })}>Yes</Chip><Chip on={f[k] === 'no'} onClick={() => set({ [k]: 'no' })}>No</Chip></div></div>{f[k] === 'no' && <p className="ex">{tip}</p>}</div>))}</div>}
      {err && <p role="alert" className="s14">{err}</p>}
      <button className="btn" style={{ flex: 'none' }}>{button}</button>
      {lead && <button type="button" className="link danger" onClick={() => {
        // A step with history is put away, not erased, so its votes stay.
        if (m.checkins.some((c) => c.lead_id === lead.id)) put('leads', { ...lead, status: 'archived' })
        else del('leads', lead.id)
        clear()
        done()
      }}>Remove this step</button>}
    </form>
  )
}

export function IfThenForm({ area, wig, done, button = 'Save plan' }: { area: Area; wig: Wig; done: () => void; button?: string }) {
  const ex = exampleFor(area.name)
  return (
    <div className="stack loose">
      <Field label="What's most likely to get in the way?" value={wig.obstacle} set={(obstacle) => put('wigs', { ...wig, obstacle })} maxLength={1000} placeholder="e.g. A busy week" />
      <Field label="If that happens, then…" value={wig.if_then} set={(if_then) => put('wigs', { ...wig, if_then })} maxLength={1000} placeholder="I will…" />
      <Example>If "{ex.obstacle.toLowerCase()}", then {ex.ifThen}.</Example>
      <button type="button" className="btn" style={{ flex: 'none' }} onClick={done}>{button}</button>
    </div>
  )
}
/** A joint goal needs both partners on board: a step each, or one for both (4.2). */
export const jointReady = (m: Model, area: Area) => {
  if (area.sharing !== 'ours') return true
  const w = m.wigOf.get(area.id)
  const ls = (w && m.leadsOf.get(w.id)) ?? []
  return ls.some((l) => l.everyone) || (ls.some((l) => l.assignee === m.me) && ls.some((l) => l.assignee === m.partnerId))
}
