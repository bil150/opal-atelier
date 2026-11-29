import { describe, expect, it } from 'vitest'
import { LibrarySort, matchesQuery, queryWords, sortPalettes } from './palette-search'

describe('searching and sorting palettes', () => {
  it('searches names without accents or case, and colour codes', () => {
    expect(queryWords('  Émeraude  DUALITÉ ')).toEqual(['emeraude', 'dualite'])
    expect(matchesQuery('Émeraude Dualité', [], queryWords('emeraude'))).toBe(true)
    expect(matchesQuery('Émeraude Dualité', [], queryWords('emeraude ombre'))).toBe(false)
    expect(matchesQuery('Lagoon', ['#0F4B3E'], queryWords('0f4b3e'))).toBe(true)
    expect(matchesQuery('Anything', [], [])).toBe(true)
  })

  it('sorts by value or warmth, keeping ties in order', () => {
    const items = ['a', 'b', 'c']
    const keys = {
      a: { value: 50, warmth: 0 },
      b: { value: 20, warmth: 0.5 },
      c: { value: 50, warmth: -0.5 },
    }
    const k = (id: string) => keys[id as keyof typeof keys]
    expect(sortPalettes(items, LibrarySort.Default, k)).toEqual(['a', 'b', 'c'])
    expect(sortPalettes(items, LibrarySort.Darkest, k)).toEqual(['b', 'a', 'c'])
    expect(sortPalettes(items, LibrarySort.Lightest, k)).toEqual(['a', 'c', 'b'])
    expect(sortPalettes(items, LibrarySort.Warmest, k)).toEqual(['b', 'a', 'c'])
    expect(sortPalettes(items, LibrarySort.Coolest, k)).toEqual(['c', 'a', 'b'])
  })
})
