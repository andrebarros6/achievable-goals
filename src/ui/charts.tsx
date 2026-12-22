import { shortDate, monthShort } from '../lib/dates'
import type { Dot } from '../lib/rules'
import type { yearPath } from '../lib/rewards'

export function Bar({ value, tick, split, size = '' }: { value: number; tick?: number; split?: number; size?: '' | 'thin' | 'thick' }) {
  const p = (n: number) => `${Math.min(100, Math.max(0, n * 100))}%`
  return (
    <div className={'track ' + size} aria-hidden="true">
      {split !== undefined && <div className="fill amber" style={{ width: p(value) }} />}
      <div className="fill" style={{ width: p(split ?? value), borderRadius: split !== undefined && split < value ? '9px 0 0 9px' : undefined }} />
      {tick !== undefined && <div className="tick" style={{ left: `min(${p(tick)}, calc(100% - 2px))` }} />}
    </div>
  )
}

export interface Axis { name: string; now: number; then: number }
export function Radar({ axes, nowLabel, thenLabel }: { axes: Axis[]; nowLabel: string; thenLabel: string }) {
  const n = axes.length, cx = 170, cy = 150
  const at = (i: number, r: number) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const }
  const poly = (f: (a: Axis, i: number) => number) => axes.map((a, i) => at(i, f(a, i)).map((v) => v.toFixed(1)).join(',')).join(' ')
  const same = axes.every((a) => a.now === a.then)
  return (
    <>
      <svg viewBox="-25 15 390 268" width="100%" style={{ display: 'block', maxWidth: 420, alignSelf: 'center' }} role="img" aria-label={`Life balance, ${nowLabel}: ${axes.map((a) => `${a.name} ${a.now}${same ? '' : ` (${thenLabel} ${a.then})`}`).join(', ')}`}>
        <g fill="none" stroke="var(--line)">
          {[2, 4, 6, 8, 10].map((r) => <polygon key={r} points={poly(() => r * 10)} />)}
          {axes.map((_, i) => { const [x, y] = at(i, 100); return <path key={i} d={`M${cx} ${cy}L${x} ${y}`} /> })}
        </g>
        {!same && <polygon points={poly((a) => a.then * 10)} fill="none" stroke="var(--mark)" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />}
        <polygon points={poly((a) => a.now * 10)} fill="var(--green)" fillOpacity=".18" stroke="var(--green)" strokeWidth="2" strokeLinejoin="round" />
        <g fontSize="12" fontWeight="600" fill="var(--ink)">
          {axes.map((a, i) => { const [x, y] = at(i, 114); return <text key={i} x={x} y={y + 4} textAnchor={x > cx + 5 ? 'start' : x < cx - 5 ? 'end' : 'middle'}>{a.name.length > 13 ? a.name.slice(0, 12) + '…' : a.name}</text> })}
        </g>
      </svg>
      {!same && (
        <div className="row s12 soft" style={{ justifyContent: 'center', gap: 16 }} aria-hidden="true">
          <span className="row" style={{ gap: 6 }}><svg width="18" height="4"><path d="M0 2h18" stroke="var(--green)" strokeWidth="3" /></svg>{nowLabel}</span>
          <span className="row" style={{ gap: 6 }}><svg width="18" height="4"><path d="M0 2h18" stroke="var(--mark)" strokeWidth="2" strokeDasharray="4 3" /></svg>{thenLabel}</span>
        </div>
      )}
    </>
  )
}

const WORD: Record<Dot, string> = { done: 'done', floor: '2-minute version', rest: 'planned rest', missed: 'missed', today: 'still open', none: 'nothing planned' }
export function Dots({ days, week }: { days: { day: string; dot: Dot }[]; week?: boolean }) {
  const n = (d: Dot) => days.filter((x) => x.dot === d).length
  const words = (Object.keys(WORD) as Dot[]).filter((d) => d !== 'none' && n(d)).map((d) => `${n(d)} ${WORD[d]}`).join(', ')
  return (
    <div className={'dots' + (week ? ' week' : '')} role="img" aria-label={`Last ${days.length} days: ${words || 'nothing yet'}`}>
      {days.map((x) => <span key={x.day} className={'dot ' + x.dot} title={`${shortDate(x.day)}: ${WORD[x.dot]}`} />)}
    </div>
  )
}

// A path of four rows joined by half-circle turns.
const PTS: [number, number][] = []
;[40, 115, 190, 265].forEach((y, r) => {
  const ltr = r % 2 === 0
  for (let i = 0; i <= 30; i++) PTS.push([ltr ? 40 + 9 * i : 310 - 9 * i, y])
  if (r < 3) for (let i = 1; i < 16; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / 16, R = 37.5
    PTS.push([(ltr ? 310 : 40) + (ltr ? 1 : -1) * R * Math.cos(a), y + R + R * Math.sin(a)])
  }
})
const CUM = PTS.reduce<number[]>((c, p, i) => [...c, i ? c[i - 1] + Math.hypot(p[0] - PTS[i - 1][0], p[1] - PTS[i - 1][1]) : 0], [])
const LEN = CUM.at(-1)!
const point = (f: number) => {
  const L = Math.min(1, Math.max(0, f)) * LEN
  let i = 1
  while (i < CUM.length - 1 && CUM[i] < L) i++
  const k = (L - CUM[i - 1]) / (CUM[i] - CUM[i - 1] || 1)
  return [PTS[i - 1][0] + (PTS[i][0] - PTS[i - 1][0]) * k, PTS[i - 1][1] + (PTS[i][1] - PTS[i - 1][1]) * k]
}
const line = (f: number) => 'M' + [...PTS.filter((_, i) => CUM[i] <= f * LEN), point(f)].map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')

export function YearPath({ data, small }: { data: ReturnType<typeof yearPath>; small?: boolean }) {
  const [hx, hy] = point(data.grown)
  const marks = data.marks.filter((m) => m.kind !== 'rest')
  return (
    <svg viewBox="-9 8 368 302" width={small ? 72 : '100%'} style={{ display: 'block', flex: 'none', maxWidth: 440, alignSelf: 'center' }}
      {...(small ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Your year path. ${data.votes} votes so far, ${marks.length} landmarks.` })}>
      <path d={line(1)} fill="none" stroke="var(--path)" strokeWidth={small ? 14 : 6} strokeLinecap="round" strokeDasharray={small ? undefined : '0.1 10'} />
      {data.votes > 0 && <path d={line(data.grown)} fill="none" stroke="var(--green)" strokeWidth={small ? 16 : 7} strokeLinecap="round" strokeDasharray={small ? undefined : '0.1 10'} />}
      {!small && <>
        {data.months.map((m, i) => { const [x, y] = point(m.at); return (i === 0 || m.at - data.months[i - 1].at > 0.03) && <text key={m.month} x={x} y={y - 14} fontSize="11" fontWeight="600" fill="var(--quiet)" textAnchor="middle">{monthShort(m.month)}</text> })}
        {data.marks.filter((m) => m.kind === 'rest').map((m, i) => { const [x, y] = point(m.at); return <path key={i} d={`M${x - 5} ${y + 13}h10M${x - 3.5} ${y + 13}v4M${x + 3.5} ${y + 13}v4`} stroke="var(--mark)" strokeWidth="2" strokeLinecap="round"><title>Rest day</title></path> })}
        {marks.map((m, i) => { const [x, y] = point(m.at); return <circle key={i} cx={x} cy={y} r="8" fill={m.kind === 'journey' ? 'var(--amber)' : 'var(--green)'} stroke="var(--card)" strokeWidth="2"><title>{m.title}</title></circle> })}
        <g transform={`translate(${Math.min(325, Math.max(25, hx))} ${hy + 26})`}><rect x="-22" y="-10" width="44" height="19" rx="6" fill="var(--ink)" /><text y="4" fontSize="11" fontWeight="600" fill="var(--on-ink)" textAnchor="middle">Today</text></g>
      </>}
    </svg>
  )
}
