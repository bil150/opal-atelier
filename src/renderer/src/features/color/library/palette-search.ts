/** Searching and sorting a list of palettes. */
import { foldText } from '@renderer/lib/swatch-chart'

/** Search words: lower-case, without accents, blanks ignored. */
export function queryWords(query: string): string[] {
  return foldText(query).split(/\s+/).filter(Boolean)
}

/** Every word must appear in the name or in a colour code. */
export function matchesQuery(name: string, colors: readonly string[], words: readonly string[]): boolean {
  if (!words.length) return true
  const haystack = foldText([name, ...colors].join(' '))
  return words.every((w) => haystack.includes(w))
}

/** Orders a list can be shown in. */
export enum LibrarySort {
  /** The list's own order (the most recent palettes last). */
  Default = 'default',
  Lightest = 'lightest',
  Darkest = 'darkest',
  Warmest = 'warmest',
  Coolest = 'coolest',
}

export interface SortKeys {
  /** Mean lightness L*, 0–100. */
  readonly value: number
  /** Mean warmth, −1 (cool) … 1 (warm). */
  readonly warmth: number
}

/** Sorts `items` by `keys` (stable: ties keep their order). */
export function sortPalettes<T>(items: readonly T[], sort: LibrarySort, keys: (item: T) => SortKeys): T[] {
  if (sort === LibrarySort.Default) return [...items]
  const by: Record<Exclude<LibrarySort, LibrarySort.Default>, (k: SortKeys) => number> = {
    [LibrarySort.Lightest]: (k) => -k.value,
    [LibrarySort.Darkest]: (k) => k.value,
    [LibrarySort.Warmest]: (k) => -k.warmth,
    [LibrarySort.Coolest]: (k) => k.warmth,
  }
  const score = by[sort]
  return items
    .map((item, i) => ({ item, i, s: score(keys(item)) }))
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.item)
}
