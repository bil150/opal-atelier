/**
 * How to make a palette's colour in paint, with what the user has: the generic colours, or their own
 * tubes (with Image study's calculation options). Same solver as the picker's recipe.
 */
import { GENERIC_PAINTS } from '@renderer/features/paints/generic-paints'
import type { PaintTube } from '@renderer/features/paints/paint-tube'
import { PaintSource } from '@renderer/features/paints/paint-options'
import type { CalculationOptions } from '@renderer/features/paints/tube-classification'
import { RecipeBlocker, computeRecipe } from '@renderer/features/image-study/recipe/recipe-logic'
import type { Locale } from '@renderer/i18n/locale'
import { solveMix, type MixRecipe } from '@renderer/lib/paint-mixer'
import { hexToRgb } from '@renderer/lib/pixels'

/** A paint of a recipe, ready to show. */
export interface RecipePaint {
  readonly id: string
  readonly name: string
  readonly hex: string
  /** Share of the mix, 0–1. */
  readonly weight: number
  /** Whole parts, when the mix has a simple ratio. */
  readonly parts: number | null
}

export interface ColourRecipe {
  readonly paints: readonly RecipePaint[]
  /** "#RRGGBB" of the simulated mix. */
  readonly mixHex: string
  /** CIEDE2000 difference to the target. */
  readonly deltaE: number
}

export type ColourRecipes =
  { readonly blocker: RecipeBlocker } | { readonly blocker: null; readonly recipes: readonly ColourRecipe[] }

const toHex = (c: { readonly r: number; readonly g: number; readonly b: number }) =>
  `#${[c.r, c.g, c.b]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()}`

function shape(
  recipe: MixRecipe,
  paint: (id: string) => { name: string; hex: string } | undefined,
): ColourRecipe {
  return {
    paints: recipe.items.map((item, i) => {
      const p = paint(item.id)
      return {
        id: item.id,
        name: p?.name ?? item.id,
        hex: p?.hex ?? '#808080',
        weight: item.weight,
        parts: recipe.parts?.[i] ?? null,
      }
    }),
    mixHex: toHex(recipe.mixRgb),
    deltaE: recipe.deltaE,
  }
}

/** The best mixes for `hex` (best first, then other sets of paints), or why there is none. */
export function recipesFor(
  hex: string,
  source: PaintSource,
  locale: Locale,
  tubes: readonly PaintTube[],
  options: CalculationOptions,
): ColourRecipes {
  const target = hexToRgb(hex)
  if (source === PaintSource.Generic) {
    const solution = solveMix(
      target,
      GENERIC_PAINTS.map((p) => ({ id: p.id, rgb: hexToRgb(p.hex) })),
    )
    if (!solution) return { blocker: RecipeBlocker.NoTubes }
    const byId = new Map(GENERIC_PAINTS.map((p) => [p.id, { name: p.name[locale], hex: p.hex }]))
    return { blocker: null, recipes: solution.alternatives.map((r) => shape(r, (id) => byId.get(id))) }
  }
  const state = computeRecipe(target, tubes, options)
  if (state.blocker !== null) return { blocker: state.blocker }
  const byId = new Map(tubes.map((t) => [t.id, { name: t.name, hex: t.hex }]))
  return { blocker: null, recipes: state.solution.alternatives.map((r) => shape(r, (id) => byId.get(id))) }
}
