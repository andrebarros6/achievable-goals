import { shortDate } from '../lib/dates'
import type { Dot } from '../lib/rules'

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
        <polygon points={poly((a) => a.now * 10)} fill="var(--main)" fillOpacity=".18" stroke="var(--main)" strokeWidth="2" strokeLinejoin="round" />
        <g fontSize="12" fontWeight="600" fill="var(--ink)">
          {axes.map((a, i) => { const [x, y] = at(i, 114); return <text key={i} x={x} y={y + 4} textAnchor={x > cx + 5 ? 'start' : x < cx - 5 ? 'end' : 'middle'}>{a.name.length > 13 ? a.name.slice(0, 12) + '…' : a.name}</text> })}
        </g>
      </svg>
      {!same && (
        <div className="row s12 soft" style={{ justifyContent: 'center', gap: 16 }} aria-hidden="true">
          <span className="row" style={{ gap: 6 }}><svg width="18" height="4"><path d="M0 2h18" stroke="var(--main)" strokeWidth="3" /></svg>{nowLabel}</span>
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
