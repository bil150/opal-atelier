import { describe, expect, it } from 'vitest'
import { PaletteContrast, analysePalette, lightnessOf } from './palette-analysis'

describe('palette analysis', () => {
  it('measures values from 0 (black) to 100 (white)', () => {
    expect(lightnessOf('#000000')).toBe(0)
    expect(lightnessOf('#FFFFFF')).toBe(100)
    expect(analysePalette(['#FFFFFF', '#000000', '#777777']).valueRange).toEqual([0, 100])
  })

  it('sees light and dark in black and white, and nothing else', () => {
    expect(analysePalette(['#000000', '#FFFFFF']).contrasts).toEqual([PaletteContrast.LightDark])
  })

  it('sees warm against cool, and complementaries, in orange and blue', () => {
    const a = analysePalette(['#E8731C', '#1F57C4'])
    expect(a.warm).toBe(1)
    expect(a.cool).toBe(1)
    expect(a.contrasts).toContain(PaletteContrast.WarmCool)
    expect(a.contrasts).toContain(PaletteContrast.Complementary)
  })

  it('sees a contrast of hue in the three primaries', () => {
    expect(analysePalette(['#E8202A', '#F2D21B', '#1D3FC4']).contrasts).toContain(PaletteContrast.Hue)
  })

  it('sees a vivid colour among dull ones', () => {
    expect(analysePalette(['#7A7A72', '#8C8A80', '#E8202A']).contrasts).toContain(PaletteContrast.Saturation)
  })

  it('finds a quiet palette quiet', () => {
    expect(analysePalette(['#C4CEF3', '#BFC8EE', '#CBD3F5']).contrasts).toEqual([])
  })
})
