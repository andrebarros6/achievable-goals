// The one sky behind Today, This year and Life. Only shapes and positions: no drawing, no free text.
import type { LifetimeGoal } from './types'

export type Point = [number, number]
export const CENTER: Point = [195, 308]

/** The 1%, in reading order: the flag and stem of the 1, the first ring, the slash, the second ring. */
export const PIECES: { d: string; mid: Point; corners: Point[] }[] = [
  { mid: [47, 178], corners: [[20, 172], [74, 130], [74, 196], [20, 216]], d: 'M20 172L74 130L74 196L20 216Z' },
  { mid: [100, 174], corners: [[74, 130], [126, 130], [126, 212], [74, 224]], d: 'M74 130L126 130L126 212L74 224Z' },
  { mid: [100, 262], corners: [[74, 224], [126, 212], [126, 306], [74, 306]], d: 'M74 224L126 212L126 306L74 306Z' },
  { mid: [186, 175], corners: [[230.3, 193.4], [167.6, 219.3], [141.7, 156.6], [204.4, 130.7]], d: 'M230.3 193.4L204.4 219.3L167.6 219.3L141.7 193.4L141.7 156.6L167.6 130.7L204.4 130.7L230.3 156.6ZM201.7 181.5L192.5 190.7L179.5 190.7L170.3 181.5L170.3 168.5L179.5 159.3L192.5 159.3L201.7 168.5Z' },
  { mid: [292, 173], corners: [[300, 130], [350, 130], [288, 211.5], [231, 220.6]], d: 'M300 130L350 130L288 211.5L231 220.6Z' },
  { mid: [225, 261], corners: [[231, 220.6], [288, 211.5], [216, 306], [166, 306]], d: 'M231 220.6L288 211.5L216 306L166 306Z' },
  { mid: [322, 258], corners: [[369.1, 277.5], [302.5, 305.1], [274.9, 238.5], [341.5, 210.9]], d: 'M369.1 277.5L341.5 305.1L302.5 305.1L274.9 277.5L274.9 238.5L302.5 210.9L341.5 210.9L369.1 238.5ZM338.6 264.9L328.9 274.6L315.1 274.6L305.4 264.9L305.4 251.1L315.1 241.4L328.9 241.4L338.6 251.1Z' },
]

/** A piece of the 1%, or one of "of" slices of it. */
export interface Share { piece: number; slice: number; of: number }
/** Splits the 1% over any number of steps, so that all of them together always complete it. */
export function shares(steps: number): Share[][] {
  const P = PIECES.length
  if (steps <= P) return Array.from({ length: steps }, (_, i) => {
    const out: Share[] = []
    for (let p = Math.floor((i * P) / steps); p < Math.floor(((i + 1) * P) / steps); p++) out.push({ piece: p, slice: 0, of: 1 })
    return out
  })
  const at = Array.from({ length: steps }, (_, i) => Math.floor((i * P) / steps))
  return at.map((piece, i) => [{ piece, slice: i - at.indexOf(piece), of: at.filter((x) => x === piece).length }])
}
/** The horizontal band a slice covers, with a small gap between slices. */
export function band({ piece, slice, of }: Share) {
  const ys = PIECES[piece].corners.map((c) => c[1]), top = Math.min(...ys), h = (Math.max(...ys) - top) / of
  return { y: top + slice * h + (slice ? 2 : -3), h: h + (slice ? (slice === of - 1 ? 1 : -2) : of === 1 ? 6 : 3), mid: [PIECES[piece].mid[0], top + (slice + 0.5) * h] as Point }
}

// Constellations. Each shape is a list of stars and the lines between them.
interface Shape { stars: Point[]; lines: [number, number][] }
const loop = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [i, (i + 1) % n])
export const SHAPES = {
  peaks: { stars: [[-15, 12], [-6, -4], [-1, 3], [6, -12], [15, 12]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  house: { stars: [[-12, -1], [0, -13], [12, -1], [12, 13], [-12, 13]], lines: [...loop(5), [0, 2]] },
  rocket: { stars: [[0, -15], [-7, -5], [7, -5], [7, 6], [13, 14], [0, 9], [-13, 14], [-7, 6]], lines: [[0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 1], [1, 0]] },
  plane: { stars: [[-14, 1], [14, -13], [4, 13], [-2, 4]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 1]] },
  gem: { stars: [[-13, -4], [-7, -13], [7, -13], [13, -4], [0, 14]], lines: [...loop(5), [0, 3]] },
  book: { stars: [[-14, -9], [0, -4], [14, -9], [14, 8], [0, 13], [-14, 8]], lines: [...loop(6), [1, 4]] },
  heart: { stars: [[0, 14], [-14, -1], [-8, -12], [0, -5], [8, -12], [14, -1]], lines: loop(6) },
} satisfies Record<string, Shape>
export type ShapeName = keyof typeof SHAPES
const BY_AREA: Record<string, ShapeName> = { Health: 'peaks', Relationships: 'house', Work: 'rocket', Fun: 'plane', Money: 'gem', Growth: 'book' }
const SPARE: ShapeName[] = ['heart', 'gem', 'plane', 'book', 'house', 'peaks', 'rocket']

export const MOST_GOALS = 6
/** One shape per goal, from the life area the person tagged. Goals never share a shape while there are shapes left. */
export function shapesFor(goals: Pick<LifetimeGoal, 'area_keys'>[]): ShapeName[] {
  const used = new Set<ShapeName>()
  return goals.map((g) => {
    const wanted = g.area_keys.map((k) => BY_AREA[k]).filter(Boolean)
    const s = [...wanted, ...SPARE].find((x) => !used.has(x)) ?? wanted[0] ?? 'heart'
    used.add(s)
    return s
  })
}
const COLS: Record<number, number[]> = { 1: [195], 2: [86, 304], 3: [68, 195, 322] }
/** Where each constellation sits around the North Star in Life. */
export function places(n: number): { at: Point; top: boolean; row: number }[] {
  const up = Math.max(1, Math.floor(n / 2)), down = n - up
  if (!n) return []
  return [...COLS[up].map((x) => ({ at: [x, 194] as Point, top: true, row: up })), ...(down ? COLS[down] : []).map((x) => ({ at: [x, 421] as Point, top: false, row: down }))]
}
/** The same constellations in miniature, on both sides of the North Star in Today. */
export function smallPlaces(n: number): { at: Point; scale: number }[] {
  const left = Math.ceil(n / 2), scale = left > 2 ? 1.25 : 1.6
  const xs = (k: number) => (k > 2 ? [28, 80, 132] : k === 2 ? [48, 120] : [84])
  return [...xs(left).slice(0, left).map((x) => ({ at: [x, 70] as Point, scale })), ...xs(n - left).slice(0, n - left).reverse().map((x) => ({ at: [390 - x, 70] as Point, scale }))]
}

/** Star i of a shape. When a goal has more steps than its shape has stars, the extra ones sit on the lines. */
export function starAt(shape: ShapeName, i: number): Point {
  const s: Shape = SHAPES[shape]
  if (i < s.stars.length) return s.stars[i]
  const k = i - s.stars.length, [a, b] = s.lines[k % s.lines.length], t = [0.5, 0.25, 0.75][Math.floor(k / s.lines.length) % 3]
  return [s.stars[a][0] + (s.stars[b][0] - s.stars[a][0]) * t, s.stars[a][1] + (s.stars[b][1] - s.stars[a][1]) * t]
}

export interface Orbit { x: number; y: number; angle: number; lifeR: number; yearR: number }
/** Each star's place in Life, and its own ring in This year, so trails never cover each other. */
export function orbits(points: Point[]): Orbit[] {
  const polar = points.map(([x, y]) => ({ x, y, angle: (Math.atan2(y - CENTER[1], x - CENTER[0]) * 180) / Math.PI, lifeR: Math.hypot(x - CENTER[0], y - CENTER[1]) }))
  const order = polar.map((_, i) => i).sort((a, b) => polar[a].lifeR - polar[b].lifeR)
  const n = points.length, inner = n > 9 ? 48 : 78, step = n > 1 ? Math.min(20, (180 - inner) / (n - 1)) : 0
  const from = n > 1 ? 180 - step * (n - 1) : 140
  return polar.map((p, i) => ({ ...p, yearR: from + order.indexOf(i) * step }))
}
