import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { TOOL_BUTTON } from '@renderer/components/ui/buttons'
import { cssColor, hexToRgb01, readableInk, type Rgb01 } from '@renderer/lib/color-theory'

interface PaletteCardProps {
  readonly name: string
  readonly colors: readonly string[]
  readonly selected: boolean
  readonly shown: (c: Rgb01) => Rgb01
  readonly onSelect: () => void
  /** Buttons under the name. */
  readonly actions: ReactNode
}

/** One palette: its colours and its name (which opens it). */
export function PaletteCard({ name, colors, selected, shown, onSelect, actions }: PaletteCardProps) {
  const { t } = useTranslation()
  return (
    <li
      className={`flex min-w-0 flex-col gap-1.5 rounded-lg border bg-paper-2 p-2 ${selected ? 'border-ink shadow-[inset_0_0_0_1px_var(--color-ink)]' : 'border-line'}`}
    >
      <div
        role="img"
        aria-label={t('color.library.swatches', { name, list: colors.join(', ') })}
        className="flex flex-col overflow-hidden rounded-md"
      >
        {colors.map((hex, i) => {
          const c = shown(hexToRgb01(hex))
          return (
            <span
              key={`${hex}-${i}`}
              aria-hidden="true"
              className="flex h-7 items-center px-2 font-mono text-[10px]"
              style={{ background: cssColor(c), color: readableInk(c) }}
            >
              {hex}
            </span>
          )
        })}
      </div>
      <h3 className="text-[13px]/snug font-semibold">
        <button
          type="button"
          aria-pressed={selected}
          aria-label={t('color.library.select', { name })}
          onClick={onSelect}
          className="text-left underline-offset-2 hover:underline"
        >
          {name}
        </button>
      </h3>
      <div className="mt-auto flex flex-wrap gap-1">{actions}</div>
    </li>
  )
}

export const CARD_ACTION = `${TOOL_BUTTON} min-h-7 px-2 text-[12px]`
