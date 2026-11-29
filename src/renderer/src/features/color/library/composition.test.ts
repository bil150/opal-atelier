import { describe, expect, it } from 'vitest'
import {
  COMPOSITION_HEIGHT,
  MAX_SQUARE,
  MIN_SQUARE,
  bringToFront,
  defaultComposition,
  moveSquare,
  resizeSquare,
  sanitizeComposition,
  sendToBack,
  setGround,
  surfaceShares,
} from './composition'

const inside = (c: ReturnType<typeof defaultComposition>) =>
  c.squares.every(
    (s) => s.x >= 0 && s.y >= 0 && s.x + s.size <= 1 + 1e-9 && s.y + s.size <= COMPOSITION_HEIGHT + 1e-9,
  )

describe('palette composition', () => {
  it('lays out every colour but the ground as a square, inside the canvas', () => {
    const c = defaultComposition(5)
    expect(c.ground).toBe(0)
    expect(c.squares.map((s) => s.color)).toEqual([1, 2, 3, 4])
    expect(inside(c)).toBe(true)
    expect(c.squares[0]!.size).toBeGreaterThan(c.squares[3]!.size)
  })

  it('keeps squares inside the canvas when moved or resized', () => {
    let c = defaultComposition(3)
    c = moveSquare(c, 0, 5, 5)
    expect(inside(c)).toBe(true)
    expect(c.squares[0]!.x + c.squares[0]!.size).toBeCloseTo(1)
    c = resizeSquare(c, 1, 10)
    expect(c.squares[1]!.size).toBe(MAX_SQUARE)
    c = resizeSquare(c, 1, 0)
    expect(c.squares[1]!.size).toBe(MIN_SQUARE)
    expect(inside(c)).toBe(true)
  })

  it('puts a square in front or behind, and swaps the ground', () => {
    const c = defaultComposition(4)
    expect(bringToFront(c, 0).squares.map((s) => s.color)).toEqual([2, 3, 1])
    expect(sendToBack(c, 2).squares.map((s) => s.color)).toEqual([3, 1, 2])
    const swapped = setGround(c, 2)
    expect(swapped.ground).toBe(2)
    expect(swapped.squares.map((s) => s.color).sort()).toEqual([0, 1, 3])
  })

  it('measures the surface each colour shows, the front one winning overlaps', () => {
    const c = {
      ground: 0,
      squares: [
        { color: 1, x: 0, y: 0, size: 0.5 },
        { color: 2, x: 0, y: 0, size: 0.25 },
      ],
    }
    const [ground, back, front] = surfaceShares(c, 3)
    expect(ground! + back! + front!).toBeCloseTo(1)
    expect(front).toBeCloseTo((0.25 * 0.25) / COMPOSITION_HEIGHT, 2)
    expect(back).toBeCloseTo((0.5 * 0.5 - 0.25 * 0.25) / COMPOSITION_HEIGHT, 2)
  })

  it('reads a stored composition back, or starts again when it no longer fits', () => {
    const c = moveSquare(defaultComposition(3), 0, 0.1, 0.1)
    expect(sanitizeComposition(JSON.parse(JSON.stringify(c)), 3)).toEqual(c)
    expect(sanitizeComposition(c, 4)).toEqual(defaultComposition(4))
    expect(sanitizeComposition({ ground: 9, squares: [] }, 3)).toEqual(defaultComposition(3))
    expect(sanitizeComposition('nope', 3)).toEqual(defaultComposition(3))
  })
})
