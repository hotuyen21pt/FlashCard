// What the pages tell the cat: how it feels, and how far it has walked along its perch.
import { useEffect, useSyncExternalStore } from 'react'

export type Mood = 'calm' | 'happy' | 'oops' | 'asleep' | 'held' | 'waiting'

interface Told {
  mood: Mood
  /** From 0 to 1. The cat walks there by itself, unless the user put it somewhere. */
  walk?: number
  /** A new value plays the mood again. */
  key: string | number
}

const CALM: Told = { mood: 'calm', key: '' }
let told = CALM
const listeners = new Set<() => void>()
function tell(next: Told) {
  told = next
  listeners.forEach((listener) => listener())
}

export const useTold = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => told,
  )

/** For a page: how the cat feels while the page is open. */
export function useCat(mood: Mood, key: string | number = '', walk?: number) {
  useEffect(() => tell({ mood, key, walk }), [mood, key, walk])
  useEffect(() => () => tell(CALM), [])
}

/** For a page whose perches come and go without a change of its size. */
export const PERCHES = 'perches'
export function perchesChanged() {
  window.dispatchEvent(new Event(PERCHES))
}

// ---- Where the user put it, for each kind of page ----

const KEY = 'flashcard.catSpots'
/**
 * The name of a perch on the page (or the floor), and how far along it: 0 to 1.
 * On its own small shelf, y says how far down the screen that is: 0 to 1.
 */
export interface Spot {
  perch: string
  at: number
  y?: number
}
export const FLOOR = 'floor'
export const OWN_SHELF = 'own'

/** All decks share one spot, and so do all study screens. */
export const pageKind = (path: string) => path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/, 'id')

function readSpots(): Record<string, Spot> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}
export function readSpot(page: string): Spot | null {
  const spot = readSpots()[page]
  return typeof spot?.perch === 'string' && spot.at >= 0 && spot.at <= 1 ? spot : null
}
export function saveSpot(page: string, spot: Spot) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readSpots(), [page]: spot }))
  } catch {
    // Storage is blocked: the cat stays there until the page changes.
  }
}
