/**
 * A free composition of a palette's colours: one colour as the ground, the others as squares the user
 * moves and resizes. Lengths are fractions of the canvas width; the canvas is COMPOSITION_HEIGHT high.
 */

export const COMPOSITION_HEIGHT = 0.75
export const MIN_SQUARE = 0.06
export const MAX_SQUARE = COMPOSITION_HEIGHT
/** One arrow-key step (moving) and one +/− step (resizing). */
export const MOVE_STEP = 0.02
export const SIZE_STEP = 0.02

export interface Square {
  /** Index of the colour in the palette. */
  readonly color: number
  /** Top-left corner. */
  readonly x: number
  readonly y: number
  /** Side. */
  readonly size: number
}

export interface Composition {
  /** Index of the ground colour. */
  readonly ground: number
  /** Every other colour, from the back to the front. */
  readonly squares: readonly Square[]
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function fit(square: Square): Square {
  const size = clamp(square.size, MIN_SQUARE, MAX_SQUARE)
  return {
    color: square.color,
    size,
    x: clamp(square.x, 0, 1 - size),
    y: clamp(square.y, 0, COMPOSITION_HEIGHT - size),
  }
}

/** Squares of decreasing size, spread from left to right, a little staggered. */
export function defaultComposition(count: number, ground = 0): Composition {
  const others = Array.from({ length: count }, (_, i) => i).filter((i) => i !== ground)
  const n = others.length
  return {
    ground,
    squares: others.map((color, k) => {
      const size = clamp(0.34 - k * 0.06, 0.12, 0.34)
      const centre = (k + 0.5) / Math.max(1, n)
      const y = k % 2 ? 0.38 : 0.12
      return fit({ color, size, x: centre - size / 2, y })
    }),
  }
}

export function moveSquare(c: Composition, k: number, dx: number, dy: number): Composition {
  return {
    ...c,
    squares: c.squares.map((s, i) => (i === k ? fit({ ...s, x: s.x + dx, y: s.y + dy }) : s)),
  }
}

/** Resizes around the square's centre. */
export function resizeSquare(c: Composition, k: number, size: number): Composition {
  return {
    ...c,
    squares: c.squares.map((s, i) => {
      if (i !== k) return s
      const next = clamp(size, MIN_SQUARE, MAX_SQUARE)
      const shift = (s.size - next) / 2
      return fit({ ...s, size: next, x: s.x + shift, y: s.y + shift })
    }),
  }
}

export function bringToFront(c: Composition, k: number): Composition {
  const s = c.squares[k]
  return s ? { ...c, squares: [...c.squares.filter((_, i) => i !== k), s] } : c
}

export function sendToBack(c: Composition, k: number): Composition {
  const s = c.squares[k]
  return s ? { ...c, squares: [s, ...c.squares.filter((_, i) => i !== k)] } : c
}

/** Another colour becomes the ground; the former ground takes its place as a square. */
export function setGround(c: Composition, color: number): Composition {
  if (color === c.ground) return c
  return {
    ground: color,
    squares: c.squares.map((s) => (s.color === color ? { ...s, color: c.ground } : s)),
  }
}

/** Share of the canvas each colour shows (overlaps counted once, for the one in front), summing to 1. */
export function surfaceShares(c: Composition, count: number, resolution = 120): number[] {
  const shares = new Array<number>(count).fill(0)
  const rows = Math.round(resolution * COMPOSITION_HEIGHT)
  for (let r = 0; r < rows; r++) {
    const y = ((r + 0.5) / rows) * COMPOSITION_HEIGHT
    for (let q = 0; q < resolution; q++) {
      const x = (q + 0.5) / resolution
      let color = c.ground
      for (const s of c.squares)
        if (x >= s.x && x < s.x + s.size && y >= s.y && y < s.y + s.size) color = s.color
      if (color < count) shares[color] = (shares[color] ?? 0) + 1
    }
  }
  const total = rows * resolution
  return shares.map((v) => v / total)
}

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** A stored composition for a palette of `count` colours; the default one when it doesn't fit. */
export function sanitizeComposition(raw: unknown, count: number): Composition {
  if (typeof raw !== 'object' || raw === null) return defaultComposition(count)
  const data = raw as { ground?: unknown; squares?: unknown }
  const ground = data.ground
  if (
    !Number.isInteger(ground) ||
    (ground as number) < 0 ||
    (ground as number) >= count ||
    !Array.isArray(data.squares)
  )
    return defaultComposition(count)
  const squares: Square[] = []
  for (const item of data.squares as unknown[]) {
    if (typeof item !== 'object' || item === null) return defaultComposition(count)
    const { color, x, y, size } = item as Record<string, unknown>
    if (!Number.isInteger(color) || !isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(size))
      return defaultComposition(count)
    squares.push(fit({ color: color as number, x, y, size }))
  }
  // Each colour other than the ground exactly once.
  const colors = squares.map((s) => s.color).sort((a, b) => a - b)
  const expected = Array.from({ length: count }, (_, i) => i).filter((i) => i !== ground)
  if (colors.join() !== expected.join()) return defaultComposition(count, ground as number)
  return { ground: ground as number, squares }
}
