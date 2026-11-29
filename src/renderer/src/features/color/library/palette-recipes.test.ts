import { describe, expect, it } from 'vitest'
import { RecipeBlocker } from '@renderer/features/image-study/recipe/recipe-logic'
import { PaintSource } from '@renderer/features/paints/paint-options'
import { TubeStatus, sanitizePaintTube } from '@renderer/features/paints/paint-tube'
import { DEFAULT_CALCULATION_OPTIONS } from '@renderer/features/paints/tube-classification'
import { Locale } from '@renderer/i18n/locale'
import { recipesFor } from './palette-recipes'

const tube = (id: string, name: string, hex: string, status = TubeStatus.Owned) =>
  sanitizePaintTube({ id, name, hex, status })!

describe('palette colour recipes', () => {
  it('mixes a colour from the generic paints, in the reader’s language', () => {
    const state = recipesFor('#1D265F', PaintSource.Generic, Locale.French, [], DEFAULT_CALCULATION_OPTIONS)
    if (state.blocker !== null) throw new Error('no recipe')
    const best = state.recipes[0]!
    expect(best.paints.length).toBeGreaterThan(0)
    expect(best.paints.reduce((sum, p) => sum + p.weight, 0)).toBeCloseTo(1, 5)
    expect(best.mixHex).toMatch(/^#[0-9A-F]{6}$/)
    expect(best.deltaE).toBeLessThan(10)
    expect(best.paints.every((p) => p.name && !/^[a-z-]+$/.test(p.name))).toBe(true)
  })

  it('mixes from the owned tubes only, and says why it can’t', () => {
    expect(
      recipesFor('#1D265F', PaintSource.Inventory, Locale.English, [], DEFAULT_CALCULATION_OPTIONS),
    ).toEqual({ blocker: RecipeBlocker.NoTubes })
    const wanted = [tube('b', 'Blue', '#1F3FB0', TubeStatus.Wanted)]
    expect(
      recipesFor('#1D265F', PaintSource.Inventory, Locale.English, wanted, DEFAULT_CALCULATION_OPTIONS),
    ).toEqual({ blocker: RecipeBlocker.NoneOwned })
    const owned = [
      tube('b', 'Blue', '#1F3FB0'),
      tube('w', 'White', '#F5F4EF'),
      tube('y', 'Yellow', '#F2D21B'),
    ]
    const state = recipesFor(
      '#8EA0E0',
      PaintSource.Inventory,
      Locale.English,
      owned,
      DEFAULT_CALCULATION_OPTIONS,
    )
    if (state.blocker !== null) throw new Error('no recipe')
    expect(state.recipes[0]!.paints.map((p) => p.name)).toContain('Blue')
  })
})
