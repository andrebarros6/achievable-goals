// Drawings of the sky. What to draw comes from lib/sky.ts, the movement from styles.css.
import { useEffect, useId, useState } from 'react'
import { band, CENTER, orbits, PIECES, places, SHAPES, shapesFor, shares, smallPlaces, starAt, type Point } from '../lib/sky'
import type { Model } from '../data/model'


export const colour = (goal: number) => `var(--g${goal < 0 ? 'x' : goal})`
const starPath = (x: number, y: number, r: number, k = 0.22) => {
  const p = [[0, -r], [r * k, -r * k], [r, 0], [r * k, r * k], [0, r], [-r * k, r * k], [-r, 0], [-r * k, -r * k]]
  return 'M' + p.map(([a, b]) => `${(x + a).toFixed(1)} ${(y + b).toFixed(1)}`).join('L') + 'Z'
}
export const Star = ({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) => <svg className="star" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={starPath(12, 12, 12)} fill={color} /></svg>

// Scattered faint stars and broken rings, always in the same places.
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const dust = (seed: number, n: number, h: number) => { const r = random(seed); return Array.from({ length: n }, () => [r() * 390, r() * h, [0.8, 1, 1.3][Math.floor(r() * 3)], [0.35, 0.5, 0.7][Math.floor(r() * 3)]]) }
const DAY_DUST = dust(11, 46, 322), SKY_DUST = dust(23, 70, 514)
const ringsOf = (seed: number, from: number, n: number) => { const r = random(seed); return Array.from({ length: n }, (_, i) => ({ r: from + i * 15, turn: Math.round(r() * 360), w: [1.3, 1.7, 2.3][Math.floor(r() * 3)], c: 'abc'[Math.floor(r() * 3)], cut: [60, 72, 90, 120][Math.floor(r() * 4)] })) }
const DAY_RINGS = ringsOf(5, 22, 21), SKY_RINGS = ringsOf(9, 28, 18)
const Dust = ({ of }: { of: number[][] }) => <g fill="var(--dust)">{of.map(([x, y, r, o], i) => <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={r} opacity={o} />)}</g>
const Meteor = ({ x, y, delay }: { x: number; y: number; delay: string }) => <g transform={`translate(${x} ${y})`}><g className="meteor" style={{ animationDelay: delay }}><path d="M0 -1.5L78 -46L2 2Z" fill="var(--main)" /><path d={starPath(0, 0, 7)} fill="var(--star)" /></g></g>
const linesOf = (shape: keyof typeof SHAPES, at: Point, k: number) => SHAPES[shape].lines.map(([a, b]) => { const p = SHAPES[shape].stars; return `M${at[0] + p[a][0] * k} ${at[1] + p[a][1] * k}L${at[0] + p[b][0] * k} ${at[1] + p[b][1] * k}` }).join('')

export interface Lit { id: string; on: boolean; goal: number }
/** Today: the steps are the pieces of the 1%. "to" tells where a piece flies when the view zooms out. */
export function OnePercent({ steps, goals = [], label, to }: { steps: Lit[]; goals?: Model['skyGoals']; label: string; to?: (id: string) => Point | undefined }) {
  const id = useId(), parts = shares(steps.length), n = steps.filter((s) => s.on).length, part = steps.length ? n / steps.length : 0
  const shapes = shapesFor(goals), spots = smallPlaces(goals.length)
  return (
    <svg viewBox="0 0 390 322" role="img" aria-label={label} className={steps.length > 0 && n === steps.length ? 'all' : ''}>
      <Dust of={DAY_DUST} /><Meteor x={350} y={20} delay="-3s" />
      <g className="sweep" style={{ transform: `rotate(${part * 98}deg)` }} fill="none" strokeLinecap="round">{DAY_RINGS.map((r) => { const v = r.cut * (0.02 + part * 0.73); return <circle key={r.r} cx="195" cy="66" r={r.r} pathLength="360" stroke={`var(--trail-${r.c})`} strokeWidth={r.w} strokeDasharray={`${v.toFixed(1)} ${(r.cut - v).toFixed(1)}`} transform={`rotate(${r.turn} 195 66)`} /> })}</g>
      {goals.map((g, i) => {
        const mine = steps.filter((s) => s.goal === i), { at, scale } = spots[i], shape = shapes[i]
        const total = Math.max(SHAPES[shape].stars.length, mine.length)
        return <g key={g.id}><path d={linesOf(shape, at, scale)} stroke="var(--lines)" strokeWidth="1.2" fill="none" />
          {Array.from({ length: total }, (_, k) => { const [a, b] = starAt(shape, k), x = at[0] + a * scale, y = at[1] + b * scale; return <g key={k}>{k < mine.length ? <><circle cx={x} cy={y} r="3.2" fill="var(--bg)" stroke="var(--dust)" strokeWidth="1.3" /><path className={'lit' + (mine[k].on ? '' : ' no')} d={starPath(x, y, 9)} fill={colour(i)} /></> : <circle cx={x} cy={y} r="2" fill="var(--dust)" />}</g> })}</g>
      })}
      <path className="north" d={starPath(195, 66, 24)} fill="var(--star)" />
      {!steps.length && PIECES.map((p, i) => <path key={i} d={p.d} fill="var(--unlit)" fillRule="evenodd" stroke="var(--lines)" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />)}
      {steps.map((s, i) => <g key={s.id} data-step={s.id}>{parts[i].map((sh) => {
        const p = PIECES[sh.piece], b = band(sh), key = `${id}${sh.piece}-${sh.slice}`, goal = to?.(s.id) ?? CENTER, o = `${b.mid[0]}px ${b.mid[1]}px`
        return <g key={key} className={'pc' + (s.on ? ' on' : '')} style={{ '--x': `${goal[0] - b.mid[0]}px`, '--y': `${goal[1] - b.mid[1]}px`, transformOrigin: o } as React.CSSProperties}>
          <clipPath id={key}><rect x="0" y={b.y} width="390" height={b.h} /></clipPath>
          <g clipPath={`url(#${key})`}>
            <path d={p.d} fill="var(--unlit)" fillRule="evenodd" stroke="var(--lines)" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />
            <path className="ol" pathLength="1" d={p.d} fill="none" stroke={colour(s.goal)} strokeWidth="2.5" strokeLinejoin="round" />
            <path className="fl" d={p.d} fill={colour(s.goal)} fillRule="evenodd" stroke="var(--bg)" strokeWidth="5" strokeLinejoin="round" style={{ transformOrigin: o }} />
          </g>
          {p.corners.filter((c) => sh.of === 1 || (c[1] >= b.y - 1 && c[1] <= b.y + b.h + 1)).map(([x, y], k) => <g key={k}><circle cx={x} cy={y} r="2.6" fill="var(--dust)" /><g className="vx" style={{ transitionDelay: `${0.55 + k * 0.09}s`, transformOrigin: `${x}px ${y}px` }}><path d={starPath(x, y, 10)} fill="var(--star)" /></g></g>)}
        </g>
      })}</g>)}
    </svg>
  )
}

/** Where each star stands in Life and in This year. */
export function skyLayout(m: Model) {
  const shapes = shapesFor(m.skyGoals), spots = places(m.skyGoals.length), nth = new Map<number, number>()
  const loose = m.stars.filter((s) => s.goal < 0).length
  const points = m.stars.map((s): Point => {
    const i = nth.get(s.goal) ?? 0
    nth.set(s.goal, i + 1)
    // A star without a lifetime goal waits close to the North Star.
    if (s.goal < 0) { const a = (2 * Math.PI * (i + 0.5)) / loose; return [CENTER[0] + 52 * Math.sin(a), CENTER[1] + 52 * Math.cos(a)] }
    const [x, y] = starAt(shapes[s.goal], i)
    return [spots[s.goal].at[0] + x * 2.7, spots[s.goal].at[1] + y * 2.7]
  })
  return { shapes, spots, stars: orbits(points).map((o, i) => ({ ...m.stars[i], ...o })) }
}
export type SkyLayout = ReturnType<typeof skyLayout>

/** This year and Life: the same stars, turning along their trails or standing in their constellations. */
export function TurningSky({ m, sky, view, picked, ahead, done, label }: { m: Model; sky: SkyLayout; view: 'day' | 'year' | 'life'; picked: number; ahead: 0 | 1 | 2; done: (goal: number) => boolean; label: string }) {
  const [cx, cy] = CENTER, year = view === 'year'
  return (
    <div className={'turning ' + view}>
      <svg viewBox="0 0 390 514" role="img" aria-label={label} aria-hidden={view === 'day'}>
        <Dust of={SKY_DUST} /><Meteor x={370} y={90} delay="-4s" />
        <g transform={`translate(${cx} ${cy})`}>
          <g className="drift" fill="none" strokeLinecap="round">{SKY_RINGS.map((r) => <circle key={r.r} r={r.r} pathLength="360" stroke={`var(--trail-${r.c})`} strokeWidth={r.w} strokeDasharray={`${r.cut * 0.55} ${r.cut * 0.45}`} transform={`rotate(${r.turn})`} />)}</g>
        </g>
        <g className="only-life">{m.skyGoals.map((g, i) => {
          const { at } = sky.spots[i], shape = sky.shapes[i], count = sky.stars.filter((s) => s.goal === i).length, on = ahead > 0 || picked === i
          const reached = done(i), points = SHAPES[shape].stars, dx = cx - at[0], dy = cy - at[1], len = Math.hypot(dx, dy)
          return <g key={g.id}>
            {!ahead && <path className={'aim' + (picked === i ? ' on' : '')} d={`M${at[0] + (dx / len) * 52} ${at[1] + (dy / len) * 52}L${cx - (dx / len) * 30} ${cy - (dy / len) * 30}`} stroke="var(--g1)" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />}
            <g className={'con' + (on || reached ? ' on' : '')}>
              <path className="join" pathLength="1" style={{ transitionDelay: `${0.7 + i * 0.16}s` }} d={linesOf(shape, at, 2.7)} stroke={reached ? colour(i) : 'var(--lines)'} strokeWidth="2" fill="none" />
              {points.map(([a, b], k) => { if (k < count) return null; const x = at[0] + a * 2.7, y = at[1] + b * 2.7, show = reached || ahead > ((k - count) % 2 ? 1 : 0)
                return <g key={k}>{!show && <circle cx={x} cy={y} r="4" fill="var(--bg)" stroke="var(--dust)" strokeWidth="1.6" />}<path className={'later' + (show ? '' : ' no')} style={{ transitionDelay: `${k * 0.12}s` }} d={starPath(x, y, 9)} fill={colour(i)} /></g> })}
            </g>
            <title>{g.text}</title>
          </g>
        })}</g>
        <g transform={`translate(${cx} ${cy})`}><g className="live">
          <g fill="none" strokeLinecap="round">{sky.stars.map((s) => {
            // After a full circle the new lap is drawn brighter over the old one.
            const laps = Math.floor(s.days / 360), now = s.days - laps * 360, c = colour(s.goal)
            return <g key={s.lead.id} transform={`rotate(${s.angle.toFixed(2)}) scale(1 -1)`}>
              {laps > 0 && <circle className="trail" r={s.yearR} stroke={c} strokeWidth="4.5" opacity=".45" />}
              {s.days > 0 && <circle className="trail" r={s.yearR} pathLength="360" stroke={c} strokeWidth="4.5" strokeDasharray={`${year ? Math.max(now, 0.01) : 0.01} 360`} />}
            </g>
          })}</g>
          {sky.stars.map((s) => { const turn = year ? s.angle - s.days : s.angle; return <g key={s.lead.id} className="orb" style={{ transform: `rotate(${turn.toFixed(2)}deg) translateX(${(year ? s.yearR : s.lifeR).toFixed(1)}px) rotate(${(-turn).toFixed(2)}deg)` }}><path d={starPath(0, 0, 10)} fill={colour(s.goal)} /></g> })}
        </g></g>
        <path className="north" d={starPath(cx, cy, 25)} fill="var(--star)" />
      </svg>
    </div>
  )
}

/** A 1% that lights up by itself, for the first screen. */
export function OnePercentIntro() {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return setN(7)
    const t = setInterval(() => setN((x) => Math.min(7, x + 1)), 450)
    return () => clearInterval(t)
  }, [])
  return <OnePercent label="A giant 1% drawn with stars, lighting up piece by piece" steps={[0, 0, 0, 1, 2, 2, 1].map((goal, i) => ({ id: String(i), goal, on: i < n }))} />
}

export interface Flight { key: number; style: React.CSSProperties }
/** The path of a shooting star from a button to the pieces that its step lights. */
export function flight(from: DOMRect, svg: DOMRect, index: number, steps: number): Flight {
  const parts = shares(steps)[index].map((s) => band(s).mid), k = svg.width / 390
  const a = [from.left + from.width / 2, from.top + from.height / 2], c = [0, 1].map((i) => [svg.left, svg.top][i] + (parts.reduce((t, p) => t + p[i], 0) / parts.length) * k)
  const px = (v: number) => `${v.toFixed(0)}px`, near = (i: number) => px(a[i] + (c[i] - a[i]) * 0.22)
  return { key: Math.random(), style: { '--a': px(a[0]), '--b': px(a[1]), '--c': px(c[0]), '--d': px(c[1]), '--e': near(0), '--f': near(1), '--r': `${((Math.atan2(c[1] - a[1], c[0] - a[0]) * 180) / Math.PI).toFixed(1)}deg` } as React.CSSProperties }
}
export const ShootingStar = ({ f, end }: { f: Flight; end: () => void }) => <svg className="fly" viewBox="0 0 140 40" aria-hidden="true" style={f.style} onAnimationEnd={end}><path d="M4 20L120 16.5V23.5Z" fill="var(--g1)" /><path d={starPath(120, 20, 17)} fill="var(--star)" /></svg>
