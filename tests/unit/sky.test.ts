import { expect, it } from 'vitest'
import { orbits, PIECES, places, shapesFor, shares, SHAPES, smallPlaces, starAt, type Point } from '../../src/lib/sky'

it('completes the 1% with any number of steps, and gives every step something to light', () => {
  for (let n = 1; n <= 40; n++) {
    const all = shares(n)
    expect(all).toHaveLength(n)
    expect(all.every((s) => s.length > 0)).toBe(true)
    PIECES.forEach((_, p) => {
      const parts = all.flat().filter((s) => s.piece === p)
      expect(parts.map((s) => s.slice)).toEqual([...Array(parts[0].of).keys()])
      expect(parts).toHaveLength(parts[0].of)
    })
  }
})
it('picks shapes by area, all different', () => {
  expect(shapesFor([{ area_keys: ['Health'] }, { area_keys: ['Work'] }])).toEqual(['peaks', 'rocket'])
  expect(new Set(shapesFor(Array(6).fill({ area_keys: ['Health'] }))).size).toBe(6)
})
it('has room for every goal and every star', () => {
  for (let n = 0; n <= 6; n++) { expect(places(n)).toHaveLength(n); expect(smallPlaces(n)).toHaveLength(n) }
  const pts = Array.from({ length: 20 }, (_, i) => starAt('plane', i))
  expect(new Set(pts.map(String)).size).toBe(19 - 4 + 4) // four stars, then 15 places on the lines
  for (const s of Object.values(SHAPES)) for (const l of s.lines) expect(Math.max(...l)).toBeLessThan(s.stars.length)
})
it('gives every star its own ring in the year', () => {
  for (const n of [1, 2, 7, 25]) {
    const r = orbits(Array.from({ length: n }, (_, i) => [40 + i * 9, 180] as Point)).map((o) => o.yearR)
    expect(new Set(r).size).toBe(n)
    expect(Math.min(...r)).toBeGreaterThan(40)
    expect(Math.max(...r)).toBeLessThanOrEqual(180.01)
  }
})
