/**
 * A palette the user composed and saved, its validation, and its exchange file. The file follows the
 * app's backup format (see image-study/settings/backup.ts): same envelope, same size limit, same errors.
 */
import { BACKUP_APP } from '@renderer/features/image-study/settings/backup'

export const USER_PALETTE_MAX_COLORS = 12
export const USER_PALETTE_NAME_MAX = 80

export interface UserPalette {
  readonly id: string
  readonly name: string
  /** "#RRGGBB", 1 to USER_PALETTE_MAX_COLORS. */
  readonly colors: readonly string[]
}

const HEX = /^#?([0-9a-f]{6})$/i

/** "#a1b2c3" / "A1B2C3" → "#A1B2C3"; null when it isn't a 6-digit colour. */
export function normalizeHex(value: unknown): string | null {
  const match = typeof value === 'string' ? HEX.exec(value.trim()) : null
  const digits = match?.[1]
  return digits ? `#${digits.toUpperCase()}` : null
}

export function sanitizeColors(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map(normalizeHex)
    .filter((c): c is string => c !== null)
    .slice(0, USER_PALETTE_MAX_COLORS)
}

export function cleanName(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, USER_PALETTE_NAME_MAX) : ''
}

let counter = 0
export function newPaletteId(now: number = Date.now()): string {
  counter = (counter + 1) % 1000
  return `p${now.toString(36)}${counter.toString(36)}`
}

/** A stored or imported palette; null when it has no valid colour. `title` is the original tool's name field. */
export function sanitizeUserPalette(raw: unknown, fallbackName: string): UserPalette | null {
  if (typeof raw !== 'object' || raw === null) return null
  const data = raw as Record<string, unknown>
  const colors = sanitizeColors(data.colors)
  if (!colors.length) return null
  const id = typeof data.id === 'string' && data.id ? data.id : newPaletteId()
  return { id, name: cleanName(data.name ?? data.title) || fallbackName, colors }
}

/** Valid palettes of a list, with unique ids (a repeated id gets a new one). */
export function sanitizeUserPaletteList(raw: unknown, fallbackName: (n: number) => string): UserPalette[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const list: UserPalette[] = []
  for (const item of raw) {
    const palette = sanitizeUserPalette(item, fallbackName(list.length + 1))
    if (!palette) continue
    const unique = seen.has(palette.id) ? { ...palette, id: newPaletteId() } : palette
    seen.add(unique.id)
    list.push(unique)
  }
  return list
}

export const PALETTES_FILE_KIND = 'palettes'
export const PALETTES_FILE_VERSION = 1
/** Larger files are refused before reading (as for the tube backup). */
export { BACKUP_MAX_BYTES as PALETTES_FILE_MAX_BYTES } from '@renderer/features/image-study/settings/backup'

export function palettesJson(palettes: readonly UserPalette[], now: Date = new Date()): string {
  return JSON.stringify(
    {
      app: BACKUP_APP,
      kind: PALETTES_FILE_KIND,
      version: PALETTES_FILE_VERSION,
      exportedAt: now.toISOString(),
      palettes: palettes.map(({ name, colors }) => ({ name, colors })),
    },
    null,
    2,
  )
}

/** "opal-palettes-2026-11-29.json" */
export function palettesFileName(now: Date = new Date()): string {
  return `opal-palettes-${now.toISOString().slice(0, 10)}.json`
}

export enum PalettesFileError {
  TooBig = 'too-big',
  Invalid = 'invalid',
  NoPalettes = 'no-palettes',
  Empty = 'empty',
}

/**
 * Reads an exchange file: this app's (`{ palettes: [...] }`) or a bare list of `{ title | name, colors }`
 * (as saved by the original palette page). Imported palettes always get new ids, so they add up.
 */
export function parsePalettesFile(
  text: string,
  fallbackName: (n: number) => string,
): UserPalette[] | PalettesFileError {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return PalettesFileError.Invalid
  }
  const list: unknown =
    typeof data === 'object' && data !== null && !Array.isArray(data) && 'palettes' in data
      ? data.palettes
      : data
  if (!Array.isArray(list)) return PalettesFileError.NoPalettes
  const withoutIds = list.map((item: unknown) =>
    typeof item === 'object' && item !== null ? { ...item, id: undefined } : item,
  )
  const palettes = sanitizeUserPaletteList(withoutIds, fallbackName)
  return palettes.length ? palettes : PalettesFileError.Empty
}

export function isPalettesFileError(value: UserPalette[] | PalettesFileError): value is PalettesFileError {
  return typeof value === 'string'
}
