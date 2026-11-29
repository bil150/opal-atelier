import { afterEach, describe, expect, it } from 'vitest'
import { PALETTES_KEY, PaletteStore } from './palette-store'

afterEach(() => localStorage.clear())

describe('PaletteStore', () => {
  it('starts empty: no palettes are installed with the app', () => {
    expect(new PaletteStore().getSnapshot()).toEqual({ palettes: [], storageOk: true })
  })

  it('saves the palettes, versioned, and reads them back', () => {
    const store = new PaletteStore()
    store.update(() => [{ id: 'a', name: 'Dusk', colors: ['#112233'] }])
    expect(JSON.parse(localStorage.getItem(PALETTES_KEY)!)).toEqual({
      v: 1,
      palettes: [{ id: 'a', name: 'Dusk', colors: ['#112233'] }],
    })
    expect(new PaletteStore().getSnapshot().palettes).toEqual([
      { id: 'a', name: 'Dusk', colors: ['#112233'] },
    ])
  })

  it('drops invalid stored entries and survives a corrupted value', () => {
    localStorage.setItem(
      PALETTES_KEY,
      JSON.stringify({
        v: 1,
        palettes: [
          { id: 'a', name: 'Ok', colors: ['#abcdef'] },
          { id: 'b', colors: [] },
        ],
      }),
    )
    expect(new PaletteStore().getSnapshot().palettes).toEqual([{ id: 'a', name: 'Ok', colors: ['#ABCDEF'] }])
    localStorage.setItem(PALETTES_KEY, '{not json')
    expect(new PaletteStore().getSnapshot()).toEqual({ palettes: [], storageOk: false })
  })

  it('tells its listeners, and starts again empty after the data was wiped', () => {
    const store = new PaletteStore()
    let calls = 0
    store.subscribe(() => calls++)
    store.update(() => [{ id: 'a', name: 'Dusk', colors: ['#112233'] }])
    localStorage.clear()
    store.reload()
    expect(calls).toBe(2)
    expect(store.getSnapshot().palettes).toEqual([])
  })
})
