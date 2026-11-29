/**
 * The user's palettes, kept in localStorage like the tubes; changes made in another tab are picked up.
 * The list starts empty: the user makes or imports their own palettes.
 */
import { useSyncExternalStore } from 'react'
import { STORAGE_PREFIX } from '@renderer/hooks/use-local-storage'
import { sanitizeUserPaletteList, type UserPalette } from './user-palette'

export const PALETTES_KEY = `${STORAGE_PREFIX}palettes`
const STORAGE_VERSION = 1

type Listener = () => void

export interface PaletteStoreSnapshot {
  readonly palettes: readonly UserPalette[]
  /** False when the browser refuses to store data (private mode, blocked storage). */
  readonly storageOk: boolean
}

/** Name given to a stored palette that lost its own (never shown in practice: names are required). */
const storedName = (n: number) => `#${n}`

export class PaletteStore {
  readonly #listeners = new Set<Listener>()
  #snapshot: PaletteStoreSnapshot

  constructor() {
    this.#snapshot = this.#load()
    addEventListener('storage', (e) => {
      if (e.key === PALETTES_KEY || e.key === null) this.reload()
    })
  }

  readonly subscribe = (listener: Listener): (() => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  readonly getSnapshot = (): PaletteStoreSnapshot => this.#snapshot

  /** Replaces the palettes (from an updater, so concurrent edits compose) and saves them. */
  readonly update = (updater: (palettes: readonly UserPalette[]) => readonly UserPalette[]): void => {
    const palettes = updater(this.#snapshot.palettes)
    let storageOk = true
    try {
      localStorage.setItem(PALETTES_KEY, JSON.stringify({ v: STORAGE_VERSION, palettes }))
    } catch {
      storageOk = false
    }
    this.#snapshot = { palettes, storageOk }
    this.#emit()
  }

  /** Re-reads storage (another tab changed it, or the user wiped this app's data). */
  readonly reload = (): void => {
    this.#snapshot = this.#load()
    this.#emit()
  }

  #load(): PaletteStoreSnapshot {
    try {
      const raw = localStorage.getItem(PALETTES_KEY)
      if (raw === null) return { palettes: [], storageOk: true }
      const data = JSON.parse(raw) as { palettes?: unknown } | null
      return { palettes: sanitizeUserPaletteList(data?.palettes, storedName), storageOk: true }
    } catch {
      return { palettes: [], storageOk: false }
    }
  }

  #emit(): void {
    for (const listener of this.#listeners) listener()
  }
}

let store: PaletteStore | null = null

export function getPaletteStore(): PaletteStore {
  store ??= new PaletteStore()
  return store
}

/** Live list of the user's palettes. */
export function useUserPalettes(): PaletteStoreSnapshot {
  const s = getPaletteStore()
  return useSyncExternalStore(s.subscribe, s.getSnapshot)
}

/** For tests: forget the singleton so the next use reads storage again. */
export function resetPaletteStoreForTests(): void {
  store = null
}
