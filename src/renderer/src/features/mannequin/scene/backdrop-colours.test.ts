import { describe, expect, it } from 'vitest'
import { backdropColours, gradientStops, luma, parseCssRgb, type Rgb } from './backdrop-colours'

const hex = (h: string): Rgb => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
]
/** Blue minus red: positive for a bluish tint, negative for a warm one. */
const tint = ([r, , b]: Rgb) => b - r

describe('mannequin backdrop colours', () => {
  it('melts the horizon into a light page, with a sky in the theme’s highlight colour', () => {
    const paper = hex('#fafaf8')
    const c = backdropColours(paper, hex('#14213d'), hex('#e6e6e6'))
    expect(c.light).toBe(true)
    expect(c.horizon).toEqual(paper)
    expect(c.top).toEqual(hex('#e6e6e6'))
    expect(c.sky).toEqual([])
    // The sky stays light, far from the former 62 % grey; the floor glows so it doesn't turn dull.
    expect(luma(c.top)).toBeGreaterThan(0.85)
    expect(luma(c.floor)).toBeGreaterThan(0.85)
    expect(c.floorGlow).toBeGreaterThan(0)
  })

  it('gives each theme its own colour', () => {
    const paper = backdropColours(hex('#f3eee3'), hex('#2b261e'), hex('#eae2d1'))
    expect(tint(paper.horizon)).toBeLessThan(0)
    expect(tint(paper.top)).toBeLessThan(0)
    expect(tint(paper.floor)).toBeLessThan(0)
    const grey = backdropColours(hex('#f4f4f4'), hex('#1d1d1d'), hex('#e6e6e6'))
    expect(tint(grey.floor)).toBeCloseTo(0)
  })

  it('draws Opal’s iridescent page gradient as the sky, the floor in its mean pearly tone', () => {
    const stops = [hex('#eef3ff'), hex('#f5edff'), hex('#ffeff4'), hex('#eefaf4')]
    const c = backdropColours(hex('#f5f2fb'), hex('#29234f'), hex('#ece4ff'), stops)
    expect(c.sky).toEqual(stops)
    expect(luma(c.horizon)).toBeGreaterThan(0.9)
    expect(tint(c.floor)).toBeGreaterThan(0)
  })

  it('lifts a dark page enough for the figure to stand out', () => {
    const paper = hex('#0f141d')
    const c = backdropColours(paper, hex('#e8ecf4'), hex('#3a3517'))
    expect(c.light).toBe(false)
    expect(luma(c.horizon)).toBeGreaterThan(luma(paper) + 0.1)
    expect(luma(c.floor)).toBeLessThan(luma(c.horizon) + 0.1)
  })

  it('reads CSS colours in their computed forms, and falls back when it cannot', () => {
    expect(parseCssRgb('rgb(255, 0, 51)', [0, 0, 0])).toEqual([1, 0, 0.2])
    expect(parseCssRgb('rgba(255, 255, 255, 0.5)', [0, 0, 0])).toEqual([1, 1, 1])
    expect(parseCssRgb('color(srgb 0.5 0.25 1)', [0, 0, 0])).toEqual([0.5, 0.25, 1])
    expect(parseCssRgb('', [0.5, 0.5, 0.5])).toEqual([0.5, 0.5, 0.5])
  })

  it('reads the stops of the page’s background gradient', () => {
    expect(
      gradientStops(
        'linear-gradient(135deg, rgb(238, 243, 255) 0%, rgb(255, 239, 244) 65%, rgb(238, 250, 244) 100%)',
      ),
    ).toEqual([hex('#eef3ff'), hex('#ffeff4'), hex('#eefaf4')])
    expect(gradientStops('none')).toEqual([])
  })
})
