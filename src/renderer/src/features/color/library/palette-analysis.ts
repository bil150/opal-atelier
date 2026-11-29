/**
 * Reading a palette with the notions of the Colour theory tab: the value of each colour, warm and cool,
 * and which of Itten's contrasts it plays on. Thresholds are indicative, tuned on the library.
 */
import {
  Temperature,
  hexToRgb01,
  hueDifference,
  temperatureOf,
  toOklch,
  warmth,
} from '@renderer/lib/color-theory'
import { rgbToLab } from '@renderer/lib/paint-mixer'

/** Keys of `color.theory.contrasts`: the contrasts a palette can show at a glance (not the simultaneous one). */
export enum PaletteContrast {
  Hue = 'hue',
  LightDark = 'lightDark',
  WarmCool = 'warmCool',
  Complementary = 'complementary',
  Saturation = 'saturation',
}

export interface PaletteAnalysis {
  /** Lightness L* of each colour, 0 (black) to 100 (white), in the palette's order. */
  readonly values: readonly number[]
  /** Darkest to lightest: lowest and highest L*. */
  readonly valueRange: readonly [number, number]
  readonly warm: number
  readonly cool: number
  readonly contrasts: readonly PaletteContrast[]
}

/** Above this OKLab chroma a colour has a clear hue. */
const CHROMATIC = 0.06
/** Spread of values (L*) from which light and dark oppose. */
const LIGHT_DARK_SPAN = 45
/** Spread of chroma from which vivid colours stand against dull ones. */
const SATURATION_SPAN = 0.1
/** Two hues within this of opposite count as complementary (as near complementaries do, 20 to 40° off). */
const OPPOSITE_TOLERANCE = 40
/** Three clear hues at least this far apart make a contrast of hue. */
const HUE_SPREAD = 60

export function lightnessOf(hex: string): number {
  const [r, g, b] = hexToRgb01(hex).map((v) => Math.round(v * 255)) as [number, number, number]
  return Math.round(rgbToLab({ r, g, b })[0])
}

export function analysePalette(hexes: readonly string[]): PaletteAnalysis {
  const values = hexes.map(lightnessOf)
  const colours = hexes.map(hexToRgb01)
  const lch = colours.map(toOklch)
  const temperatures = colours.map(temperatureOf)
  const warm = temperatures.filter((t) => t === Temperature.Warm).length
  const cool = temperatures.filter((t) => t === Temperature.Cool).length
  const hues = lch.filter((c) => c.c >= CHROMATIC).map((c) => c.h)
  const chromas = lch.map((c) => c.c)
  const low = Math.min(...values)
  const high = Math.max(...values)

  const contrasts: PaletteContrast[] = []
  const distinct = hues.filter((h, i) =>
    hues.slice(0, i).every((k) => Math.abs(hueDifference(h, k)) >= HUE_SPREAD),
  )
  if (distinct.length >= 3) contrasts.push(PaletteContrast.Hue)
  if (high - low >= LIGHT_DARK_SPAN) contrasts.push(PaletteContrast.LightDark)
  if (warm && cool) contrasts.push(PaletteContrast.WarmCool)
  if (
    hues.some((h, i) =>
      hues.slice(i + 1).some((k) => 180 - Math.abs(hueDifference(h, k)) <= OPPOSITE_TOLERANCE),
    )
  )
    contrasts.push(PaletteContrast.Complementary)
  if (Math.max(...chromas) - Math.min(...chromas) >= SATURATION_SPAN)
    contrasts.push(PaletteContrast.Saturation)

  return { values, valueRange: [low, high], warm, cool, contrasts }
}

const sortKeyCache = new Map<string, { readonly value: number; readonly warmth: number }>()

/** Mean lightness and warmth of a palette, for sorting; remembered by colour list. */
export function paletteSortKeys(hexes: readonly string[]): {
  readonly value: number
  readonly warmth: number
} {
  const id = hexes.join()
  let keys = sortKeyCache.get(id)
  if (!keys) {
    const n = hexes.length || 1
    keys = {
      value: hexes.reduce((sum, hex) => sum + lightnessOf(hex), 0) / n,
      warmth: hexes.reduce((sum, hex) => sum + warmth(hexToRgb01(hex)), 0) / n,
    }
    sortKeyCache.set(id, keys)
  }
  return keys
}
