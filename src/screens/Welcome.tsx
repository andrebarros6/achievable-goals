import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { APP_NAME, TAGLINE } from '../brand'
import { startJourney } from '../data/actions'
import { preview, setPreview, type Preview } from '../data/session'
import { useToday } from '../data/model'
import { sample } from '../data/demo'
import { getState, replaceAll } from '../data/store'
import { DEMO } from '../data/supabase'
import { ANCHORS } from '../lib/templates'
import { Chip, Field, Page } from '../ui/kit'
import { Bar, Radar } from '../ui/charts'
import { OnePercentIntro } from '../ui/sky'

const CHAIN = [['Lifetime goal', 'Raise a family in a calm, secure home'], ['This year', 'Calm about money'], ['Yearly goal', 'Emergency fund from 400 € to 3,000 €'], ['Today', 'After lunch, move 5 € to savings']]
const PHASES = [['Reflect · one week', 'A short session each day, at your pace. Life vision first, then this year, then goals.'], ['Commit · Day 7', 'See the whole plan on one screen and commit to it in your own words.'], ['Act · a few minutes a day', 'Tick tiny steps and watch real bars move. Missing a day is fine.']]
const AXES = [['Health', 6, 5], ['Money', 5, 4], ['Work', 6, 6], ['Relationships', 8, 7], ['Growth', 6, 5], ['Fun', 5, 6]].map(([name, now, then]) => ({ name, now, then }) as { name: string; now: number; then: number })

export function Welcome() {
  const step = Number(useParams().step ?? 1)
  const nav = useNavigate()
  const today = useToday()
  const [p, setP] = useState<Preview>(preview)
  const upd = (x: Partial<Preview>) => { setPreview(x); setP({ ...p, ...x }) }
  const next = `/start/${step + 1}`
  const signedIn = !!getState().me
  const finish = () => {
    if (!signedIn) return nav('/signin')
    beginFromPreview(today)
    nav('/')
  }
  return (
    <Page title={APP_NAME} back={step > 1 ? (step === 2 ? '/' : `/start/${step - 1}`) : undefined}>
      {step > 1 && <p className="s13 quiet">Before you start · {step} of 5</p>}
      {step === 1 && <>
        <div className="row between" style={{ minHeight: 44 }}><b style={{ fontFamily: 'var(--display)' }}>{APP_NAME}</b>{!signedIn && <Link className="link" to="/signin" style={{ alignSelf: 'center' }}>Sign in</Link>}</div>
        <div style={{ margin: '-8px -20px 0', position: 'relative', zIndex: -1 }} className="hero"><OnePercentIntro /></div>
        <h1 style={{ fontSize: 34 }}>Get in the 1%.</h1>
        <p className="b">Better than yesterday’s you, that is. {TAGLINE}</p>
        <p className="soft">Design the life you want, then turn it into one tiny step for today. Each step is small. Together they compound.</p>
        <div className="card">
          <div className="big" style={{ color: 'var(--pair)' }}>1.01<sup style={{ fontSize: 20 }}>365</sup> ≈ 37×</div>
          <p className="s14 soft">Get 1% better each day and after a year you're about 37 times better than where you started.</p>
        </div>
        <p className="s14 quiet"><i>"Compound interest is the eighth wonder of the world."</i> Habits compound too.</p>
        <Link className="btn push" style={{ flex: 'none' }} to={next}>Show me what I'll get</Link>
        {DEMO && <button className="btn alt" style={{ flex: 'none' }} onClick={() => void replaceAll(sample()).then(() => nav('/today'))}>Look around with sample data</button>}
        <Link className="s13 quiet center" to="/privacy">Privacy</Link>
      </>}
      {step === 2 && <>
        <div className="row"><span className="lbl">What you'll have at the end</span><span className="tag amber">Example</span></div>
        <h1 style={{ fontSize: 23 }}>A clear view of how your life is going</h1>
        <div className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <span className="big" style={{ color: 'var(--pair)' }}>56</span>
          <div><div className="b s14">Alignment score</div><div className="s13 soft">How well your daily steps serve your lifetime goals. Up from 48 last month.</div></div>
        </div>
        <div className="card"><div className="b s14">Life balance</div><Radar axes={AXES} nowLabel="Now" thenLabel="January" /></div>
        <div className="card">
          <div className="row between s14"><b>Money · Emergency fund</b><span className="soft">Ahead of pace</span></div>
          <Bar value={0.31} tick={0.28} />
          <div className="s14">1,200 € of 3,000 €, from 400 € in January</div>
        </div>
        <Link className="btn push" style={{ flex: 'none' }} to={next}>How do I get there?</Link>
      </>}
      {step === 3 && <>
        <div className="row"><span className="lbl">How it works</span><span className="tag amber">Example</span></div>
        <h1 style={{ fontSize: 23 }}>From the life you want to one step today</h1>
        <div className="stack tight">{CHAIN.map(([k, v], i) => <div key={k} className="card" style={{ padding: '8px 12px', gap: 2, marginLeft: i * 10 }}><div className="lbl">{k}</div><div className="s14 b">{v}</div></div>)}</div>
        <ol className="stack" style={{ margin: 0, padding: 0, listStyle: 'none' }}>{PHASES.map(([t, d], i) => <li key={t} className="row top"><span className="node done">{i + 1}</span><div><div className="b s15">{t}</div><div className="s14 soft">{d}</div></div></li>)}</ol>
        <Link className="btn push" style={{ flex: 'none' }} to={next}>How long does it take?</Link>
      </>}
      {step === 4 && <>
        <h1 style={{ fontSize: 23 }}>About 3 to 4 hours, over a week. That's the point.</h1>
        <p className="s15 soft">A good plan needs thought, and thoughts need time to settle. You'll spend 20 to 40 minutes a day for 7 days. Everything saves as you go.</p>
        <button className="opt" aria-pressed={p.pace === 'deep'} onClick={() => upd({ pace: 'deep' })}><span className="b">Reflect deeply <span className="tag on">Recommended</span></span><span className="s14 soft">The 7-day journey: life vision, lifetime goals, this year, then goals and daily steps.</span></button>
        <button className="opt" aria-pressed={p.pace === 'small'} onClick={() => upd({ pace: 'small' })}><span className="b">Start small, deepen later</span><span className="s14 soft">One area and one daily step today. The full journey stays open for when you're ready.</span></button>
        <div className="card">
          <div className="b s14" id="who">Who is this plan for?</div>
          <div className="row wrap" role="group" aria-labelledby="who"><Chip on={!p.couple} onClick={() => upd({ couple: false })}>Just me</Chip><Chip on={p.couple} onClick={() => upd({ couple: true })}>Me and my partner</Chip></div>
          {p.couple && <p className="s13 soft">You each reflect alone first, then compare and write a shared vision together. You'll get a link to invite your partner.</p>}
        </div>
        <Link className="btn push" style={{ flex: 'none' }} to={next}>{p.pace === 'deep' ? 'Next: my first tiny habit' : 'Next'}</Link>
      </>}
      {step === 5 && <>
        {p.pace === 'deep' ? <>
          <div className="lbl">Your first tiny habit</div>
          <h1 style={{ fontSize: 23 }}>Come back to reflect, a little each day</h1>
          <p className="s15 soft">This is your first daily step, starting now. It ends after Day 7, when your real daily steps take over.</p>
          <div className="stack tight"><span className="label" id="after">After…</span><div className="row wrap" role="group" aria-labelledby="after">{ANCHORS.filter((a) => a.text !== 'work').map((a) => <Chip key={a.text} on={p.anchor === a.text} onClick={() => upd({ anchor: a.text, time: a.time })}>{a.text}</Chip>)}</div></div>
          <div className="card mint"><div><b>After {p.anchor}</b>, open today's reflection.</div><div className="s13 soft">2-minute version: read yesterday's answers and add one line.</div></div>
          <div className="card">
            <label className="check"><span className="grow">Email me each day's question</span><input type="checkbox" checked={p.emails} onChange={(e) => upd({ emails: e.target.checked })} /></label>
            {p.emails && <Field label="At" type="time" value={p.time} set={(time) => time && upd({ time })} />}
            <p className="s13 soft">Today's question, with a link straight into it. You can pause or stop from any email.</p>
          </div>
        </> : <>
          <div className="lbl">Start small</div>
          <h1 style={{ fontSize: 23 }}>One area, one goal, one tiny step</h1>
          <p className="s15 soft">It takes about ten minutes. Then you check in once a day.</p>
        </>}
        <Field label="What should we call you?" value={p.name} set={(name) => upd({ name })} maxLength={80} placeholder="First name" />
        <button className="btn push" style={{ flex: 'none' }} onClick={finish}>{signedIn ? (p.pace === 'deep' ? 'Start my journey' : 'Start small') : 'Next: save my plan to an account'}</button>
      </>}
    </Page>
  )
}

export function beginFromPreview(today: string) {
  const p = preview()
  startJourney({ ...p, today, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' })
}
