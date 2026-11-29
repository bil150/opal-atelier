import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from '@renderer/components/ui/Dialog'
import { Note } from '@renderer/components/ui/Panel'
import { BUTTON, BUTTON_DANGER, BUTTON_GHOST, FIELD, LABEL } from '@renderer/components/ui/buttons'
import { cssColor, hexToRgb01, readableInk } from '@renderer/lib/color-theory'
import { matchesQuery, queryWords } from './palette-search'
import { USER_PALETTE_MAX_COLORS, USER_PALETTE_NAME_MAX, normalizeHex } from './user-palette'

/** What the editor opens on: a new palette (possibly copied from another), or a saved one. */
export interface EditorTarget {
  /** Saved palette being edited; null for a new one. */
  readonly id: string | null
  readonly name: string
  readonly colors: readonly string[]
}

interface PaletteEditorProps {
  readonly target: EditorTarget | null
  /** Palettes to take colours from, with their shown names. */
  readonly sources: readonly {
    readonly id: string
    readonly name: string
    readonly colors: readonly string[]
  }[]
  readonly onSave: (name: string, colors: readonly string[]) => void
  readonly onDelete: () => void
  readonly onClose: () => void
}

/** Palettes offered to pick colours from at once. */
const PICK_LIMIT = 12

/** The window where a palette of the user's is created, changed or deleted. */
export function PaletteEditor({ target, sources, onSave, onDelete, onClose }: PaletteEditorProps) {
  const { t } = useTranslation()
  const title = target?.id
    ? t('color.library.editorEdit', { name: target.name })
    : t('color.library.editorNew')
  return (
    <Dialog open={target !== null} title={title} closeLabel={t('color.library.close')} onClose={onClose}>
      {target ? (
        // Keyed so that each opening starts from its own target.
        <EditorForm
          key={`${target.id ?? 'new'}-${target.name}-${target.colors.join()}`}
          target={target}
          sources={sources}
          onSave={onSave}
          onDelete={onDelete}
          onClose={onClose}
        />
      ) : null}
    </Dialog>
  )
}

function EditorForm({
  target,
  sources,
  onSave,
  onDelete,
  onClose,
}: Omit<PaletteEditorProps, 'target'> & { readonly target: EditorTarget }) {
  const { t } = useTranslation()
  const [name, setName] = useState(target.name)
  const [colors, setColors] = useState<readonly string[]>(target.colors)
  const [query, setQuery] = useState('')
  const nameId = useId()
  const pickId = useId()
  const full = colors.length >= USER_PALETTE_MAX_COLORS

  const add = (hex: string) => {
    if (!full) setColors((list) => [...list, hex])
  }
  const change = (i: number, value: string) => {
    const hex = normalizeHex(value)
    if (hex) setColors((list) => list.map((c, k) => (k === i ? hex : c)))
  }
  const remove = (i: number) => setColors((list) => list.filter((_, k) => k !== i))

  const words = queryWords(query)
  const picks = sources.filter((p) => matchesQuery(p.name, p.colors, words)).slice(0, PICK_LIMIT)

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (colors.length) onSave(name, colors)
      }}
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className={LABEL}>
          {t('color.library.nameLabel')}
        </label>
        <input
          id={nameId}
          type="text"
          value={name}
          maxLength={USER_PALETTE_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          className={FIELD}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={LABEL}>
          {t('color.library.editorColors', { count: colors.length, max: USER_PALETTE_MAX_COLORS })}
        </span>
        <ul className="flex flex-wrap gap-1.5">
          {colors.map((hex, i) => {
            const c = hexToRgb01(hex)
            return (
              <li
                key={i}
                className="relative h-12 w-14 overflow-hidden rounded-md border border-line"
                style={{ background: cssColor(c) }}
              >
                <input
                  type="color"
                  value={hex.toLowerCase()}
                  aria-label={t('color.library.colorLabel', { n: i + 1, hex })}
                  title={hex}
                  onChange={(e) => change(i, e.target.value)}
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
                <button
                  type="button"
                  aria-label={t('color.library.removeColor', { n: i + 1 })}
                  onClick={() => remove(i)}
                  className="absolute top-0 right-0 z-10 grid size-5 place-items-center rounded-bl-md text-[11px]"
                  style={{ background: readableInk(c), color: cssColor(c) }}
                >
                  ✕
                </button>
              </li>
            )
          })}
          {full ? null : (
            <li>
              <button
                type="button"
                aria-label={t('color.library.addSwatch')}
                title={t('color.library.addSwatch')}
                onClick={() => add(colors.at(-1) ?? '#808080')}
                className="grid h-12 w-14 place-items-center rounded-md border border-dashed border-line text-lg hover:border-ink"
              >
                +
              </button>
            </li>
          )}
        </ul>
        {colors.length ? null : <Note>{t('color.library.editorEmpty')}</Note>}
        {full ? <Note>{t('color.library.full', { max: USER_PALETTE_MAX_COLORS })}</Note> : null}
      </div>

      <fieldset className="flex flex-col gap-2 rounded-lg border border-line p-3" disabled={full}>
        <legend className="px-1 text-sm font-semibold">{t('color.library.pickTitle')}</legend>
        <label htmlFor={pickId} className="sr-only">
          {t('color.library.search')}
        </label>
        <input
          id={pickId}
          type="search"
          value={query}
          placeholder={t('color.library.search')}
          onChange={(e) => setQuery(e.target.value)}
          className={`${FIELD} min-h-9`}
        />
        <ul className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2 overflow-y-auto">
          {picks.map((p) => (
            <li key={p.id} className="flex flex-col gap-1">
              <span className="truncate text-[12px] font-medium">{p.name}</span>
              <div className="flex overflow-hidden rounded-md">
                {p.colors.map((hex, i) => (
                  <button
                    key={`${hex}-${i}`}
                    type="button"
                    aria-label={t('color.library.addColor', { hex })}
                    title={t('color.library.addColor', { hex })}
                    onClick={() => add(hex)}
                    className="h-7 flex-1 focus-visible:relative focus-visible:z-10 disabled:cursor-default"
                    style={{ background: hex }}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
        <Note>{t('color.library.pickHelp')}</Note>
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!colors.length} className={BUTTON}>
          {target.id ? t('color.library.update') : t('color.library.save')}
        </button>
        <button type="button" onClick={onClose} className={BUTTON_GHOST}>
          {t('color.library.cancel')}
        </button>
        {target.id ? (
          <button type="button" onClick={onDelete} className={`${BUTTON_DANGER} ml-auto`}>
            {t('color.library.delete')}
          </button>
        ) : null}
      </div>
    </form>
  )
}
