import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Dialog } from '@renderer/components/ui/Dialog'
import { Note } from '@renderer/components/ui/Panel'
import { Segmented } from '@renderer/components/ui/Segmented'
import { TOOL_BUTTON } from '@renderer/components/ui/buttons'
import { QualityMeter } from '@renderer/features/image-study/recipe/QualityMeter'
import { RecipeBlocker } from '@renderer/features/image-study/recipe/recipe-logic'
import { CALCULATION_KEY, sanitizeCalculation } from '@renderer/features/image-study/image-study-settings'
import { PaintSource } from '@renderer/features/paints/paint-options'
import { useTubes } from '@renderer/features/paints/tube-store'
import { readStored } from '@renderer/hooks/use-local-storage'
import { toLocale } from '@renderer/i18n/locale'
import { cssColor, hexToRgb01, readableInk, type Rgb01 } from '@renderer/lib/color-theory'
import { ToolPath } from '@renderer/routes'
import { CompositionEditor } from './CompositionEditor'
import { PaletteReading } from './PaletteReading'
import { lightnessOf } from './palette-analysis'
import { recipesFor } from './palette-recipes'

const BLOCKER_TEXT = {
  [RecipeBlocker.NoTarget]: 'imageStudy.recipe.pickColour',
  [RecipeBlocker.NoTubes]: 'imageStudy.recipe.addTubes',
  [RecipeBlocker.NoneOwned]: 'imageStudy.recipe.activateTubes',
  [RecipeBlocker.AllBlackOrEffect]: 'imageStudy.recipe.noBlacksNoEffects',
  [RecipeBlocker.AllBlack]: 'imageStudy.recipe.noBlacks',
  [RecipeBlocker.AllEffect]: 'imageStudy.recipe.noEffects',
} as const

export interface ConsultTarget {
  /** Palette id: its composition is remembered under it. */
  readonly id: string
  readonly name: string
  readonly colors: readonly string[]
}

interface PaletteConsultProps {
  readonly target: ConsultTarget | null
  readonly source: PaintSource
  readonly onSource: (source: PaintSource) => void
  readonly shown: (c: Rgb01) => Rgb01
  readonly onClose: () => void
}

/** The proportion check, folded at first: it opens only when asked for. */
function ProportionCheck({
  target,
  shown,
}: {
  readonly target: ConsultTarget
  readonly shown: (c: Rgb01) => Rgb01
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  return (
    <section className="flex flex-col gap-2.5 rounded-xl border border-line">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left text-[15px] font-semibold hover:bg-highlight"
        >
          {t('color.library.composition.title')}
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={`size-4 flex-none fill-none stroke-current stroke-2 transition-transform [stroke-linecap:round] [stroke-linejoin:round] motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h3>
      {open ? (
        <div id={bodyId} className="px-3.5 pb-3.5">
          <CompositionEditor id={target.id} name={target.name} colors={target.colors} shown={shown} />
        </div>
      ) : null}
    </section>
  )
}

/** A palette in full: its reading as in the theory cards, each colour and how to mix it, then its proportions. */
export function PaletteConsult({ target, source, onSource, shown, onClose }: PaletteConsultProps) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={target !== null}
      title={target?.name ?? ''}
      closeLabel={t('color.library.close')}
      onClose={onClose}
    >
      {target ? (
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-2.5 rounded-xl bg-panel p-3.5">
            <h3 className="text-[13px] font-semibold opacity-70">{t('color.library.analysis')}</h3>
            <PaletteReading name={target.name} colors={target.colors} shown={shown} />
          </section>
          <section className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold">{t('color.library.consultColours')}</h3>
              <Segmented
                label={t('color.library.recipeSource')}
                value={source}
                onChange={onSource}
                options={Object.values(PaintSource).map((s) => ({
                  value: s,
                  label: t(`paints.sources.${s}`),
                }))}
              />
            </div>
            <ul className="flex flex-col gap-2">
              {target.colors.map((hex, i) => (
                <ColourRow key={`${hex}-${i}`} n={i + 1} hex={hex} source={source} shown={shown} />
              ))}
            </ul>
            <Note>{t('studio.indicative')}</Note>
          </section>
          <ProportionCheck target={target} shown={shown} />
        </div>
      ) : null}
    </Dialog>
  )
}

function Swatch({ color, label, className = '' }: { color: Rgb01; label: string; className?: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`block rounded-md border border-line ${className}`}
      style={{ background: cssColor(color) }}
    />
  )
}

/** One colour of the palette; its recipe is computed only when asked for. */
function ColourRow({
  n,
  hex,
  source,
  shown,
}: {
  readonly n: number
  readonly hex: string
  readonly source: PaintSource
  readonly shown: (c: Rgb01) => Rgb01
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const bodyId = useId()
  const colour = shown(hexToRgb01(hex))
  return (
    <li className="overflow-hidden rounded-xl border border-line bg-paper-2">
      <div className="flex items-center gap-3 p-2">
        <span
          className="grid h-11 w-14 flex-none place-items-center rounded-lg font-mono text-[11px] font-semibold"
          style={{ background: cssColor(colour), color: readableInk(colour) }}
        >
          {n}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-mono text-sm font-semibold">{hex}</span>
          <span className="text-xs opacity-65">
            {t('color.library.valueOf', { value: lightnessOf(hex) })}
          </span>
        </span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          aria-label={t('color.library.howToLabel', { hex })}
          onClick={() => setOpen(!open)}
          className={`${TOOL_BUTTON} min-h-9`}
        >
          {t('color.library.howTo')}
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={`size-4 fill-none stroke-current stroke-2 transition-transform [stroke-linecap:round] [stroke-linejoin:round] ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>
      {open ? (
        <div id={bodyId} className="border-t border-line p-3">
          <Recipe hex={hex} source={source} shown={shown} />
        </div>
      ) : null}
    </li>
  )
}

function Recipe({
  hex,
  source,
  shown,
}: {
  readonly hex: string
  readonly source: PaintSource
  readonly shown: (c: Rgb01) => Rgb01
}) {
  const { t, i18n } = useTranslation()
  const locale = toLocale(i18n.resolvedLanguage)
  const tubes = useTubes().tubes
  const options = useMemo(
    () =>
      sanitizeCalculation(
        readStored(CALCULATION_KEY, null, (v): v is object | null => typeof v === 'object'),
      ),
    [],
  )
  const state = useMemo(
    () => recipesFor(hex, source, locale, tubes, options),
    [hex, source, locale, tubes, options],
  )
  const [k, setK] = useState(0)

  if (state.blocker !== null)
    return (
      <div className="flex flex-col gap-1.5">
        <p className="text-[13px]">{t(BLOCKER_TEXT[state.blocker])}</p>
        <Link to={ToolPath.ImageStudyPaints} className="self-start text-[13px] underline underline-offset-2">
          {t('imageStudy.recipe.openPaints')}
        </Link>
      </div>
    )

  const total = state.recipes.length
  const recipe = state.recipes[Math.min(k, total - 1)]
  if (!recipe) return null
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <div className="flex overflow-hidden rounded-lg border border-line">
          <div className="flex flex-col items-center">
            <Swatch
              color={shown(hexToRgb01(hex))}
              label={t('imageStudy.recipe.targetLabel')}
              className="h-12 w-14 rounded-none border-0"
            />
            <span className="py-0.5 text-[10px] font-semibold opacity-70">
              {t('imageStudy.recipe.target')}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <Swatch
              color={shown(hexToRgb01(recipe.mixHex))}
              label={t('imageStudy.recipe.mixLabel')}
              className="h-12 w-14 rounded-none border-0"
            />
            <span className="py-0.5 text-[10px] font-semibold opacity-70">{t('imageStudy.recipe.mix')}</span>
          </div>
        </div>
        <QualityMeter deltaE={recipe.deltaE} />
      </div>
      <ul aria-label={t('color.library.recipeOf', { hex })} className="flex flex-col gap-1.5">
        {recipe.paints.map((p) => (
          <li key={p.id} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className="size-[18px] flex-none rounded border border-line"
              style={{ background: cssColor(shown(hexToRgb01(p.hex))) }}
            />
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            {p.parts !== null ? (
              <span className="text-[13px] tabular-nums opacity-70">
                {t('imageStudy.recipe.parts', { count: p.parts })}
              </span>
            ) : null}
            <b className="w-11 text-right tabular-nums">{Math.round(p.weight * 100)} %</b>
          </li>
        ))}
      </ul>
      {total > 1 ? (
        <button
          type="button"
          onClick={() => setK((v) => (v + 1) % total)}
          title={t('imageStudy.recipe.nextTitle', { n: Math.min(k, total - 1) + 1, total })}
          className={`${TOOL_BUTTON} self-start`}
        >
          {t('imageStudy.recipe.next')} ·{' '}
          {t('imageStudy.recipe.count', { n: Math.min(k, total - 1) + 1, total })}
        </button>
      ) : null}
    </div>
  )
}
