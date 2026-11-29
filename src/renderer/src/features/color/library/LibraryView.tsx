import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Dashboard, Toolbar } from '@renderer/components/studio/Dashboard'
import { StudioLayout } from '@renderer/components/studio/studio-options'
import { Note } from '@renderer/components/ui/Panel'
import { GreyIcon, ToggleButton } from '@renderer/components/ui/Segmented'
import { BUTTON, BUTTON_GHOST } from '@renderer/components/ui/buttons'
import { isOneOf, useStoredSettings } from '@renderer/hooks/use-local-storage'
import { toGrey, type Rgb01 } from '@renderer/lib/color-theory'
import { copyText } from '@renderer/platform/clipboard'
import { SaveOutcome, saveFile } from '@renderer/platform/save-file'
import { sanitizeLibrary, type LibrarySettings } from '../color-settings'
import { CARD_ACTION, PaletteCard } from './PaletteCard'
import { PaletteConsult, type ConsultTarget } from './PaletteConsult'
import { PaletteEditor, type EditorTarget } from './PaletteEditor'
import { SearchBar } from './SearchBar'
import { paletteSortKeys } from './palette-analysis'
import { LibrarySort, matchesQuery, queryWords, sortPalettes } from './palette-search'
import { getPaletteStore, useUserPalettes } from './palette-store'
import {
  PALETTES_FILE_MAX_BYTES,
  PalettesFileError,
  cleanName,
  isPalettesFileError,
  newPaletteId,
  palettesFileName,
  palettesJson,
  parsePalettesFile,
  type UserPalette,
} from './user-palette'

/** Palettes drawn at once; "Show more" adds as many. */
const PAGE = 60

interface Shown {
  readonly palette: UserPalette
  readonly name: string
}

interface Message {
  readonly text: string
  readonly bad: boolean
}

/**
 * My palettes: the palettes the user makes or imports (none at first) — to view (reading, composition,
 * recipes), add, edit, delete, and save to or read from a file.
 */
export function LibraryView() {
  const { t } = useTranslation()
  const [settings, update] = useStoredSettings('color:library', sanitizeLibrary)
  const { palettes: mine, storageOk } = useUserPalettes()
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [grey, setGrey] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  const [editor, setEditor] = useState<EditorTarget | null>(null)
  const [consult, setConsult] = useState<ConsultTarget | null>(null)
  const shown = (c: Rgb01) => (grey ? toGrey(c) : c)
  const say = (text: string, bad = false) => setMessage({ text, bad })
  const set = (patch: Partial<LibrarySettings>) => update((s) => ({ ...s, ...patch }))

  const all: Shown[] = useMemo(() => mine.map((palette) => ({ palette, name: palette.name })), [mine])
  const list = sortPalettes(
    all.filter((p) => matchesQuery(p.name, p.palette.colors, queryWords(query))),
    settings.sort,
    (p) => paletteSortKeys(p.palette.colors),
  )
  const visible = list.slice(0, limit)

  const openConsult = ({ palette, name }: Shown) => {
    set({ selectedId: palette.id })
    setConsult({ id: palette.id, name, colors: palette.colors })
  }
  const openEditor = ({ palette, name }: Shown) => setEditor({ id: palette.id, name, colors: palette.colors })

  const save = (rawName: string, colors: readonly string[]) => {
    const typed = cleanName(rawName)
    const id = editor?.id
    if (id && mine.some((p) => p.id === id)) {
      const name = typed || t('color.library.untitled', { n: mine.length })
      getPaletteStore().update((ps) => ps.map((p) => (p.id === id ? { ...p, name, colors } : p)))
      say(t('color.library.updated', { name }))
      set({ selectedId: id })
    } else {
      const name = typed || t('color.library.untitled', { n: mine.length + 1 })
      const created = newPaletteId()
      getPaletteStore().update((ps) => [...ps, { id: created, name, colors }])
      say(t('color.library.saved', { name }))
      set({ selectedId: created })
    }
    setEditor(null)
  }
  const remove = ({ palette, name }: Shown) => {
    if (!window.confirm(t('color.library.deleteConfirm', { name }))) return
    getPaletteStore().update((ps) => ps.filter((x) => x.id !== palette.id))
    update((s) => ({ ...s, selectedId: s.selectedId === palette.id ? null : s.selectedId }))
    setEditor(null)
    say(t('color.library.deleted', { name }))
  }
  const copyPalette = ({ palette }: Shown) => {
    void copyText(palette.colors.join(', ')).then((ok) =>
      ok ? say(t('color.library.copied')) : say(t('color.library.copyFailed'), true),
    )
  }

  // ---- file: the same mechanism as the tube backup (image study > settings) ----
  const exportPalettes = async () => {
    if (!mine.length) {
      say(t('color.library.nothingToExport'), true)
      return
    }
    const now = new Date()
    const outcome = await saveFile(new Blob([palettesJson(mine, now)], { type: 'application/json' }), {
      suggestedName: palettesFileName(now),
      mimeType: 'application/json',
      extensions: ['.json'],
      description: 'JSON',
    })
    if (outcome === SaveOutcome.Saved) say(t('color.library.exported', { count: mine.length }))
  }
  const importPalettes = async (file: File | undefined) => {
    if (!file) return
    if (file.size > PALETTES_FILE_MAX_BYTES) {
      say(t(`color.library.importErrors.${PalettesFileError.TooBig}`), true)
      return
    }
    const result = parsePalettesFile(await file.text(), (n) =>
      t('color.library.untitled', { n: mine.length + n }),
    )
    if (isPalettesFileError(result)) {
      say(t(`color.library.importErrors.${result}`), true)
      return
    }
    getPaletteStore().update((ps) => [...ps, ...result])
    say(t('color.library.imported', { count: result.length }))
  }

  const sorts = Object.values(LibrarySort).map((value) => ({
    value,
    label: t(`color.library.sorts.${value}`),
  }))
  const isSort = isOneOf(Object.values(LibrarySort))

  const stage = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEditor({ id: null, name: '', colors: [] })}
          className={BUTTON}
        >
          {t('color.library.newPalette')}
        </button>
        <button type="button" onClick={() => void exportPalettes()} className={BUTTON_GHOST}>
          {t('color.library.export')}
        </button>
        <label className={`${BUTTON_GHOST} cursor-pointer`}>
          {t('color.library.import')}
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              void importPalettes(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <SearchBar
        searchLabel={t('color.library.search')}
        query={query}
        onQuery={(next) => {
          setQuery(next)
          setLimit(PAGE)
        }}
        sortLabel={t('color.library.sort')}
        sort={settings.sort}
        sorts={sorts}
        onSort={(next) => {
          if (isSort(next)) set({ sort: next })
        }}
        count={t('color.library.count', { count: list.length })}
      />
      {message ? (
        <p
          role={message.bad ? 'alert' : 'status'}
          className={`rounded-md border px-3 py-2 text-sm ${message.bad ? 'border-bad bg-bad-bg text-bad' : 'border-line'}`}
        >
          {message.text}
        </p>
      ) : null}
      {storageOk ? null : <Note>{t('color.library.storageOff')}</Note>}
      <div className="min-h-70 overflow-y-auto overscroll-contain rounded-lg border border-line bg-paper p-2.5 max-sm:min-h-0 max-sm:flex-1 max-sm:p-1.5 sm:h-[min(62vh,640px)]">
        {visible.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2.5 max-sm:gap-1.5">
            {visible.map((p) => (
              <PaletteCard
                key={p.palette.id}
                name={p.name}
                colors={p.palette.colors}
                selected={settings.selectedId === p.palette.id}
                shown={shown}
                onSelect={() => openConsult(p)}
                actions={
                  <>
                    <button
                      type="button"
                      aria-label={t('color.library.consultLabel', { name: p.name })}
                      onClick={() => openConsult(p)}
                      className={CARD_ACTION}
                    >
                      {t('color.library.consult')}
                    </button>
                    <button
                      type="button"
                      aria-label={t('color.library.editLabel', { name: p.name })}
                      onClick={() => openEditor(p)}
                      className={CARD_ACTION}
                    >
                      {t('color.library.edit')}
                    </button>
                    <button
                      type="button"
                      aria-label={t('color.library.deleteLabel', { name: p.name })}
                      onClick={() => remove(p)}
                      className={`${CARD_ACTION} text-bad`}
                    >
                      {t('color.library.delete')}
                    </button>
                    <button
                      type="button"
                      aria-label={t('color.library.copyLabel', { name: p.name })}
                      onClick={() => copyPalette(p)}
                      className={CARD_ACTION}
                    >
                      {t('color.library.copy')}
                    </button>
                  </>
                }
              />
            ))}
          </ul>
        ) : (
          <p className="p-3 text-center text-sm opacity-70">
            {mine.length ? t('color.library.noMatch') : t('color.library.noneSaved')}
          </p>
        )}
        {list.length > visible.length ? (
          <div className="mt-3 flex justify-center">
            <button type="button" onClick={() => setLimit((n) => n + PAGE)} className={BUTTON_GHOST}>
              {t('color.library.showMore')}
            </button>
          </div>
        ) : null}
      </div>
      <Toolbar label={t('color.library.settings')}>
        <ToggleButton pressed={grey} onToggle={() => setGrey(!grey)} label={t('studio.greyView')}>
          <GreyIcon />
        </ToggleButton>
      </Toolbar>
      <Note>{t('color.library.backupNote')}</Note>
      <PaletteEditor
        target={editor}
        sources={all.map((p) => ({ id: p.palette.id, name: p.name, colors: p.palette.colors }))}
        onSave={save}
        onDelete={() => {
          const own = all.find((p) => p.palette.id === editor?.id)
          if (own) remove(own)
        }}
        onClose={() => setEditor(null)}
      />
      <PaletteConsult
        target={consult}
        source={settings.recipeSource}
        onSource={(recipeSource) => set({ recipeSource })}
        shown={shown}
        onClose={() => setConsult(null)}
      />
    </>
  )

  // Palettes are read, composed and edited in their own windows: no side panel, the list takes the width.
  return (
    <Dashboard layout={StudioLayout.Focus} stage={stage} panels={null} stageLabel={t('color.tabs.library')} />
  )
}
