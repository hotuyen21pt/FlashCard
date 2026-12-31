// How the books stand on the shelf, and what they show about their cards.
import type { Deck } from './api'
import { deckName, localToday } from './format'
import { saveShelf, type Shelf } from './progress'
import { knownDeck } from './store'
import { fit } from './tiers'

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

/** There are always two tiers, and room for one more book. */
const MIN_TIERS = 2

/** The books on their tiers. Until the user moves one, they are spread evenly. */
export function onTiers(decks: Deck[], shelf: Shelf | undefined, room: number): Deck[][] {
  const books = arrange(decks, shelf)
  const count = Math.max(MIN_TIERS, Math.ceil((books.length + 1) / room))
  const rows = Array.from({ length: count }, (): Deck[] => [])
  const size = Math.ceil((books.length + 1) / count)
  books.forEach((deck, i) => {
    const tier = shelf?.tiers.length ? tierOf(shelf, deck.id) : Math.floor(i / size)
    // A wider screen has fewer tiers.
    rows[Math.min(tier, count - 1)].push(deck)
  })
  return fit(rows, room)
}

/** Pinned and new books are on the first one. */
const tierOf = (shelf: Shelf, id: string) =>
  shelf.pinned.includes(id) ? 0 : (shelf.tiers[shelf.order.indexOf(id)] ?? 0)

/** Among the pinned books it becomes pinned, behind others it is not any more. */
export function placeBook(rows: string[][], id: string, pinned: string[]) {
  const order = rows.flat()
  const pins = order.filter((other) => other !== id && pinned.includes(other))
  const at = rows[0].indexOf(id)
  const isPinned = at >= 0 && (at < pins.length || (at === pins.length && pinned.includes(id)))
  saveShelf(
    order,
    order.filter((other) => (other === id ? isPinned : pinned.includes(other))),
    rows.flatMap((ids, tier) => ids.map(() => tier)),
  )
}

/** By the day of each deck. Pinned books stay in front, and the tiers are filled evenly again. */
export function sortByDay(decks: Deck[], pinned: string[], newestFirst: boolean) {
  const sorted = [...decks].sort((a, b) => {
    const days = a.study_date.localeCompare(b.study_date) * (newestFirst ? -1 : 1)
    return days || deckName(a).localeCompare(deckName(b), 'vi', { numeric: true })
  })
  const ids = sorted.map(({ id }) => id)
  saveShelf(
    ids,
    ids.filter((id) => pinned.includes(id)),
  )
}

export function setPinned(decks: Deck[], shelf: Shelf | undefined, id: string, on: boolean) {
  const pinned = (shelf?.pinned ?? []).filter((other) => other !== id)
  const order = arrange(decks, shelf).map((deck) => deck.id)
  saveShelf(
    order,
    on ? [...pinned, id] : pinned,
    shelf?.tiers.length ? order.map((other) => tierOf(shelf, other)) : [],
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
