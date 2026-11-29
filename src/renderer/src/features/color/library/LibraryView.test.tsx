import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Locale } from '@renderer/i18n/locale'
import { renderApp } from '@tests/helpers/render-app'

interface StoredPalette {
  id: string
  name: string
  colors: string[]
}

const stored = (key: string): unknown => JSON.parse(localStorage.getItem(`opal:${key}`) ?? 'null')
const storedPalettes = () => (stored('palettes') as { palettes: StoredPalette[] } | null)?.palettes ?? []
const storePalettes = (palettes: readonly StoredPalette[]) =>
  localStorage.setItem('opal:palettes', JSON.stringify({ v: 1, palettes }))
const nameButtons = () => screen.getAllByRole('button', { name: /^View [^:]+$/ })

const LAGOON = {
  id: 'lagoon',
  name: 'Lagoon',
  colors: ['#0F4B3E', '#107965', '#4CD6C0', '#C6EAE0', '#DEFAF3'],
}
const DUSK = { id: 'dusk', name: 'Dusk', colors: ['#2E1C26', '#6E3F40', '#AD8B71', '#E0D8A7'] }
const EMERALD = {
  id: 'emerald',
  name: 'Émeraude Dualité',
  colors: ['#614921', '#BFD1F4', '#F5D0ED', '#135D1B'],
}

describe('My palettes', () => {
  it('starts empty, and says how to begin', async () => {
    await renderApp('/color/library', Locale.English)
    expect(screen.getByRole('tab', { name: 'My palettes' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('0 palettes')).toBeInTheDocument()
    expect(screen.getByText(/^No palette yet: create one/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Restore/ })).toBeNull()
    expect(storedPalettes()).toEqual([])
  })

  it('shows a long list a page at a time', async () => {
    storePalettes(
      Array.from({ length: 70 }, (_, i) => ({ id: `p${i}`, name: `Palette ${i}`, colors: ['#123456'] })),
    )
    await renderApp('/color/library', Locale.English)
    expect(screen.getByText('70 palettes')).toBeInTheDocument()
    expect(nameButtons()).toHaveLength(60)
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(nameButtons()).toHaveLength(70)
  })

  it('finds palettes without accents, and sorts them', async () => {
    storePalettes([LAGOON, DUSK, EMERALD])
    await renderApp('/color/library', Locale.French)
    await userEvent.type(screen.getByRole('searchbox'), 'emeraude dualite')
    expect(screen.getByText('1 palette')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Consulter Émeraude Dualité' })).toBeInTheDocument()
    await userEvent.clear(screen.getByRole('searchbox'))

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Trier' }), 'darkest')
    expect(screen.getAllByRole('button', { name: /^Consulter [^:]+$/ })[0]).toHaveTextContent('Dusk')
    expect(stored('color:library')).toMatchObject({ sort: 'darkest' })
  })

  it('opens a palette to read it as the theory tab would', async () => {
    storePalettes([LAGOON])
    await renderApp('/color/library', Locale.English)
    await userEvent.click(screen.getByRole('button', { name: 'View Lagoon' }))
    const view = screen.getByRole('dialog', { name: 'Lagoon' })
    expect(within(view).getByRole('img', { name: /^Colours of Lagoon on the wheel/ })).toBeInTheDocument()
    expect(within(view).getByRole('img', { name: /^Values of Lagoon/ })).toBeInTheDocument()
    expect(within(view).getByText('Light-dark')).toBeInTheDocument()
  })

  it('checks the proportions: squares to move, resize, stack, on a chosen ground', async () => {
    storePalettes([LAGOON])
    await renderApp('/color/library', Locale.English)
    await userEvent.click(screen.getByRole('button', { name: 'View Lagoon' }))
    const view = screen.getByRole('dialog', { name: 'Lagoon' })
    // Below the mixes, folded until asked for.
    const toggle = within(view).getByRole('button', { name: 'Proportion check' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(view).queryByRole('group', { name: 'Proportion check of Lagoon' })).toBeNull()
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const canvas = within(view).getByRole('group', { name: 'Proportion check of Lagoon' })
    within(canvas)
      .getByRole('button', { name: /^Colour 2, #107965: 34 % wide/ })
      .focus()
    await userEvent.keyboard('{ArrowRight}++')
    expect(within(canvas).getByRole('button', { name: /^Colour 2, #107965: 38 % wide/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(view).getByRole('slider', { name: 'Size of colour 2' })).toHaveValue('38')

    await userEvent.click(within(view).getByRole('button', { name: 'Ground: colour 3, #4CD6C0' }))
    expect(within(canvas).getByRole('button', { name: /^Colour 1, #0F4B3E/ })).toBeInTheDocument()
    expect(within(view).getByText(/^Colour 3: \d+ %$/)).toBeInTheDocument()
    const saved = stored('color:library:compositions') as Record<string, { layout: { ground: number } }>
    expect(saved.lagoon?.layout.ground).toBe(2)
  })

  it('tells how to mix each colour, with generic colours or with my tubes', async () => {
    storePalettes([LAGOON])
    await renderApp('/color/library', Locale.English)
    await userEvent.click(screen.getByRole('button', { name: 'View Lagoon' }))
    const view = screen.getByRole('dialog', { name: 'Lagoon' })
    const how = within(view).getByRole('button', { name: 'How to mix #0F4B3E' })
    await userEvent.click(how)
    expect(how).toHaveAttribute('aria-expanded', 'true')
    const paints = within(view).getByRole('list', { name: 'Paints for #0F4B3E' })
    expect(within(paints).getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(within(view).getByText(/^ΔE /)).toBeInTheDocument()

    await userEvent.click(within(view).getByRole('button', { name: 'My inventory' }))
    expect(within(view).getByText('Add some tubes.')).toBeInTheDocument()
    expect(stored('color:library')).toMatchObject({ recipeSource: 'inventory' })
  })

  it('creates a palette with the colour picker, edits it and deletes it', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await renderApp('/color/library', Locale.English)
    await userEvent.click(screen.getByRole('button', { name: '+ New palette' }))
    let editor = screen.getByRole('dialog', { name: 'New palette' })
    await userEvent.type(within(editor).getByRole('textbox', { name: 'Name of the palette' }), 'Night')
    await userEvent.click(within(editor).getByRole('button', { name: 'Add a colour' }))
    await userEvent.click(within(editor).getByRole('button', { name: 'Add a colour' }))
    await userEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('“Night” saved in My palettes.')).toHaveAttribute('role', 'status')
    expect(storedPalettes()).toMatchObject([{ name: 'Night', colors: ['#808080', '#808080'] }])

    await userEvent.click(screen.getByRole('button', { name: 'Edit Night' }))
    editor = screen.getByRole('dialog', { name: 'Edit “Night”' })
    await userEvent.click(within(editor).getByRole('button', { name: 'Remove colour 1' }))
    await userEvent.click(within(editor).getByRole('button', { name: 'Update' }))
    expect(storedPalettes()).toMatchObject([{ name: 'Night', colors: ['#808080'] }])

    await userEvent.click(screen.getByRole('button', { name: 'Delete Night' }))
    expect(confirm).toHaveBeenCalledWith('Delete the palette “Night”?')
    expect(storedPalettes()).toEqual([])
  })

  it('takes colours from the other palettes when composing one', async () => {
    storePalettes([LAGOON])
    await renderApp('/color/library', Locale.English)
    await userEvent.click(screen.getByRole('button', { name: '+ New palette' }))
    const editor = screen.getByRole('dialog', { name: 'New palette' })
    await userEvent.click(within(editor).getByRole('button', { name: 'Add #4CD6C0 to the palette' }))
    await userEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    expect(storedPalettes().at(-1)).toMatchObject({ name: 'Palette 2', colors: ['#4CD6C0'] })
  })

  it('cancels without saving, and deletes from the editor too', async () => {
    storePalettes([DUSK])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await renderApp('/color/library', Locale.English)
    await userEvent.click(screen.getByRole('button', { name: 'Edit Dusk' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove colour 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(storedPalettes()).toEqual([DUSK])
    await userEvent.click(screen.getByRole('button', { name: 'Edit Dusk' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    expect(storedPalettes()).toEqual([])
  })

  it('imports a palette file, adding to the palettes already there', async () => {
    storePalettes([DUSK])
    await renderApp('/color/library', Locale.English)
    // A list of { title, colors }, as the original palette page saved, or any file with such a list.
    const file = JSON.stringify({ palettes: [{ id: 1, title: 'Sea', colors: ['#1D265F', '#C4CEF3'] }] })
    await userEvent.upload(
      screen.getByLabelText('Import palettes (JSON)'),
      new File([file], 'palettes.json', { type: 'application/json' }),
    )
    expect(await screen.findByText('1 palette imported.')).toBeInTheDocument()
    expect(storedPalettes()).toMatchObject([
      { name: 'Dusk' },
      { name: 'Sea', colors: ['#1D265F', '#C4CEF3'] },
    ])
  })

  it('explains why a file is refused', async () => {
    await renderApp('/color/library', Locale.English)
    await userEvent.upload(
      screen.getByLabelText('Import palettes (JSON)'),
      new File(['{"tubes":[]}'], 'tubes.json', { type: 'application/json' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('This file has no palettes.')
  })

  it('exports the palettes as a JSON file', async () => {
    storePalettes([DUSK])
    // jsdom has no object URLs: the download path of saveFile needs them.
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:palettes')
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = createObjectURL
        static override revokeObjectURL = vi.fn()
      },
    )
    await renderApp('/color/library', Locale.English)
    await userEvent.click(screen.getByRole('button', { name: 'Export palettes (JSON)' }))
    expect(await screen.findByText('1 palette exported.')).toBeInTheDocument()
    const blob = createObjectURL.mock.calls[0]![0]
    expect(JSON.parse(await blob.text())).toMatchObject({
      app: 'opal-atelier',
      kind: 'palettes',
      palettes: [{ name: 'Dusk', colors: DUSK.colors }],
    })
    vi.unstubAllGlobals()
  })
})
