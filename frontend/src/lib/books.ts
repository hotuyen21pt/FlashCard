// How the books stand on the shelf, and what they show about their cards.
import type { Deck } from './api'
import { localToday } from './format'
import { saveShelf, type Shelf } from './progress'
import { knownDeck } from './store'

/** A card counts as known when its next time is this far away. */
const KNOWN_DAYS = 7
const DUSTY_DAYS = 4
const DUSTY_KEY = 'flashcard.dusty'

/** Pinned books, then new ones, then the others as the user put them. */
export function arrange(decks: Deck[], shelf?: Shelf): Deck[] {
  if (!shelf) return decks
  const group = ({ id }: Deck) => (shelf.pinned.includes(id) ? 0 : 1)
  // A new book has no place yet, -1, and so comes first. They keep the order of the server.
  return [...decks].sort(
    (a, b) => group(a) - group(b) || shelf.order.indexOf(a.id) - shelf.order.indexOf(b.id),
  )
}

/** Among the pinned books it becomes pinned, behind others it is not any more. */
export function placeBook(order: string[], id: string, pinned: string[]) {
  const others = order.filter((other) => other !== id)
  const pins = others.filter((other) => pinned.includes(other))
  const at = order.indexOf(id)
  const isPinned = at < pins.length || (at === pins.length && pinned.includes(id))
  saveShelf(
    order,
    order.filter((other) => (other === id ? isPinned : pinned.includes(other))),
  )
}

export function setPinned(decks: Deck[], shelf: Shelf | undefined, id: string, on: boolean) {
  const pinned = (shelf?.pinned ?? []).filter((other) => other !== id)
  saveShelf(
    arrange(decks, shelf).map((deck) => deck.id),
    on ? [...pinned, id] : pinned,
  )
}

export interface BookState {
  /** The share of cards that the user knows, from 0 to 1. */
  known: number
  /** Something has waited for days. */
  dusty: boolean
}

export function stateOf(id: string): BookState {
  const cards = knownDeck(id)?.cards ?? []
  const oldest = localToday(-DUSTY_DAYS)
  return {
    known: cards.length
      ? cards.filter((card) => (card.interval_days ?? 0) >= KNOWN_DAYS).length / cards.length
      : 0,
    dusty: cards.some((card) => card.due_on <= oldest),
  }
}

/** The books that were dusty when the shelf was last seen, to show how the dust goes away. */
export function readDusty(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(DUSTY_KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}
export const saveDusty = (ids: string[]) => localStorage.setItem(DUSTY_KEY, JSON.stringify(ids))

let returned: string | null = null
/** The book that was studied last. The shelf shows once how it is put back. */
export const returnBook = (id: string | null) => {
  returned = id
}
export const returnedBook = () => returned
