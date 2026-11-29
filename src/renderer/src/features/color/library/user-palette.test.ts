import { describe, expect, it } from 'vitest'
import { BACKUP_APP } from '@renderer/features/image-study/settings/backup'
import {
  PALETTES_FILE_VERSION,
  PalettesFileError,
  USER_PALETTE_MAX_COLORS,
  isPalettesFileError,
  normalizeHex,
  palettesFileName,
  palettesJson,
  parsePalettesFile,
  sanitizeUserPalette,
  sanitizeUserPaletteList,
} from './user-palette'

const untitled = (n: number) => `Palette ${n}`

describe('user palettes', () => {
  it('normalises colour codes', () => {
    expect(normalizeHex('#a1b2c3')).toBe('#A1B2C3')
    expect(normalizeHex(' A1B2C3 ')).toBe('#A1B2C3')
    expect(normalizeHex('#abc')).toBeNull()
    expect(normalizeHex(12)).toBeNull()
  })

  it('keeps only valid colours, up to the maximum, and a clean name', () => {
    const many = Array.from({ length: 20 }, () => '#112233')
    const p = sanitizeUserPalette(
      { id: 'x', name: '  My   blues ', colors: ['#123456', 'nope', ...many] },
      'P',
    )
    expect(p).toMatchObject({ id: 'x', name: 'My blues' })
    expect(p?.colors).toHaveLength(USER_PALETTE_MAX_COLORS)
    expect(p?.colors[0]).toBe('#123456')
    expect(sanitizeUserPalette({ name: 'Empty', colors: ['bad'] }, 'P')).toBeNull()
    expect(sanitizeUserPalette({ colors: ['#123456'] }, 'Fallback')?.name).toBe('Fallback')
  })

  it('gives a new id to a repeated one', () => {
    const list = sanitizeUserPaletteList(
      [
        { id: 'a', name: 'One', colors: ['#111111'] },
        { id: 'a', name: 'Two', colors: ['#222222'] },
      ],
      untitled,
    )
    expect(list).toHaveLength(2)
    expect(list[0]!.id).toBe('a')
    expect(list[1]!.id).not.toBe('a')
  })

  it('exports in the app’s backup envelope and reads it back with new ids', () => {
    const now = new Date('2026-11-29T10:00:00Z')
    const text = palettesJson([{ id: 'a', name: 'Dusk', colors: ['#112233', '#445566'] }], now)
    expect(JSON.parse(text)).toEqual({
      app: BACKUP_APP,
      kind: 'palettes',
      version: PALETTES_FILE_VERSION,
      exportedAt: '2026-11-29T10:00:00.000Z',
      palettes: [{ name: 'Dusk', colors: ['#112233', '#445566'] }],
    })
    expect(palettesFileName(now)).toBe('opal-palettes-2026-11-29.json')
    const back = parsePalettesFile(text, untitled)
    expect(isPalettesFileError(back)).toBe(false)
    expect(back).toMatchObject([{ name: 'Dusk', colors: ['#112233', '#445566'] }])
  })

  it('reads the original palette page’s file (a list of { title, colors })', () => {
    const text = JSON.stringify([
      { id: 1, title: 'Sea', colors: ['#1D265F', '#C4CEF3'] },
      { id: 2, colors: ['#ffffff'] },
    ])
    expect(parsePalettesFile(text, untitled)).toMatchObject([
      { name: 'Sea', colors: ['#1D265F', '#C4CEF3'] },
      { name: 'Palette 2', colors: ['#FFFFFF'] },
    ])
  })

  it('reports what is wrong with a file', () => {
    expect(parsePalettesFile('{', untitled)).toBe(PalettesFileError.Invalid)
    expect(parsePalettesFile('{"tubes":[]}', untitled)).toBe(PalettesFileError.NoPalettes)
    expect(parsePalettesFile('{"palettes":[{"colors":["x"]}]}', untitled)).toBe(PalettesFileError.Empty)
  })
})
