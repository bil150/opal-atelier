import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Note } from '@renderer/components/ui/Panel'
import {
  GAMUT_RADIUS,
  cssColor,
  fromOklab,
  gamutPoint,
  hexToRgb01,
  polygonPath,
  readableInk,
  ringHueOklab,
  sectorPath,
  toGrey,
  type Rgb01,
} from '@renderer/lib/color-theory'
import { ToolPath } from '@renderer/routes'
import { analysePalette } from './palette-analysis'

const f2 = (v: number) => v.toFixed(2)

interface PaletteReadingProps {
  readonly name: string
  readonly colors: readonly string[]
  readonly shown: (c: Rgb01) => Rgb01
}

/**
 * A palette read as in the Colour theory tab: its colours on the hue/chroma disc, linked like a harmony;
 * its values from dark to light; the contrasts it plays on.
 */
export function PaletteReading({ name, colors, shown }: PaletteReadingProps) {
  const { t } = useTranslation()
  const analysis = analysePalette(colors)
  const points = colors.map((hex) => ({ hex, ...gamutPoint(hexToRgb01(hex)) }))
  const linked = [...points].sort((a, b) => a.angle - b.angle).map((p) => p.point)
  const byValue = colors
    .map((hex, i) => ({ hex, value: analysis.values[i] ?? 0 }))
    .sort((a, b) => a.value - b.value)
  const [low, high] = analysis.valueRange

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-center gap-3">
        <svg
          viewBox="-104 -104 208 208"
          role="img"
          aria-label={t('color.library.wheelFigure', { name, list: colors.join(', ') })}
          className="block h-auto w-full"
        >
          {Array.from({ length: 120 }, (_, i) => {
            const a = i * 3
            return (
              <path
                key={a}
                d={sectorPath(a - 1.5, a + 1.6, 100, 93)}
                fill={cssColor(shown(fromOklab(ringHueOklab(a))))}
              />
            )
          })}
          <circle
            cx="0"
            cy="0"
            r={GAMUT_RADIUS}
            className="fill-none stroke-line stroke-[.6] [stroke-dasharray:2_2]"
          />
          {linked.length > 1 ? (
            <path
              d={polygonPath(linked)}
              className="fill-none stroke-ink stroke-1 opacity-50 [stroke-dasharray:3_3]"
            />
          ) : null}
          {points.map((p, i) => (
            <circle
              key={i}
              cx={f2(p.point[0])}
              cy={f2(p.point[1])}
              r="7"
              fill={cssColor(shown(hexToRgb01(p.hex)))}
              className="stroke-ink stroke-[1.6]"
            />
          ))}
        </svg>
        <div className="flex min-w-0 flex-col gap-1.5">
          <div
            role="img"
            aria-label={t('color.library.valuesFigure', {
              name,
              list: byValue.map((c) => c.value).join(', '),
            })}
            className="flex h-16 overflow-hidden rounded-md border border-line"
          >
            {byValue.map((c, i) => {
              const colour = hexToRgb01(c.hex)
              const value = toGrey(colour)
              return (
                <div key={i} className="flex flex-1 flex-col">
                  <span className="flex-1" style={{ background: cssColor(shown(colour)) }} />
                  <span
                    className="grid flex-1 place-items-center text-[11px] font-semibold tabular-nums"
                    style={{ background: cssColor(value), color: readableInk(value) }}
                  >
                    {c.value}
                  </span>
                </div>
              )
            })}
          </div>
          <p className="text-[13px]/snug">{t('color.library.valueRange', { low, high })}</p>
          <p className="text-[13px]/snug">
            {t('color.library.warmCool', { warm: analysis.warm, cool: analysis.cool })}
          </p>
        </div>
      </div>
      <Note>{t('color.library.wheelHelp')}</Note>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-[13px] font-semibold opacity-70">{t('color.library.contrasts')}</h3>
        {analysis.contrasts.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {analysis.contrasts.map((c) => (
              <li
                key={c}
                className="rounded-full border border-line bg-paper-2 px-2.5 py-1 text-[13px] font-medium"
              >
                {t(`color.theory.contrasts.${c}.title`)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px]">{t('color.library.noContrast')}</p>
        )}
        <Link to={ToolPath.ColorTheory} className="self-start text-[13px] underline underline-offset-2">
          {t('color.library.theoryLink')}
        </Link>
      </div>
    </>
  )
}
