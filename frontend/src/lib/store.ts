// What the app knows about decks, kept while moving between pages. The server
// takes about a second to answer, so pages show this first and refresh behind it,
// and ratings and new cards are saved in the background.
import { useSyncExternalStore } from 'react'
import {
  api,
  ApiError,
  errorText,
  writesSettled,
  writeCount,
  type Card,
  type CardText,
  type Deck,
  type DeckDetail,
  type Rating,
} from './api'
import { localToday } from './format'

const LIST_KEY = 'flashcard.decks'
/** A study session may start from a copy this recent without asking the server. */
const FRESH_MS = 5 * 60_000

/** A new card that the server does not have yet. */
export interface Draft {
  key: number
  deckId: string
  text: CardText
  error: string
}

let list = savedList()
let drafts: Draft[] = []
const details = new Map<string, { deck: DeckDetail; at: number }>()

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useDecks = () => useSyncExternalStore(subscribe, () => list)
export const useDeck = (id: string) =>
  useSyncExternalStore(subscribe, () => details.get(id)?.deck ?? null)
export const useDrafts = () => useSyncExternalStore(subscribe, () => drafts)
export const useUnsavedReviews = () => useSyncExternalStore(subscribe, unsavedReviews)

// ---- Reading ----

/** The list from the last visit today. Older numbers of due cards would be wrong. */
function savedList(): Deck[] | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LIST_KEY) ?? '')
    return saved.day === localToday() && Array.isArray(saved.decks) ? saved.decks : null
  } catch {
    return null
  }
}

function setList(decks: Deck[]) {
  list = decks
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify({ day: localToday(), decks }))
  } catch {
    // Storage is full or blocked. The app works without the copy.
  }
}

const loading = new Map<string, Promise<unknown>>()

/** Reads from the server. An answer that crossed a change made here is out of date: ask again. */
function read<T>(key: string, get: () => Promise<T>): Promise<T> {
  async function run() {
    for (;;) {
      await writesSettled()
      const before = writeCount()
      const result = await get()
      if (writeCount() === before) return result
    }
  }
  const running = loading.get(key) as Promise<T> | undefined
  if (running) return running
  const started = run().finally(() => loading.delete(key))
  loading.set(key, started)
  return started
}

export async function loadDecks(): Promise<Deck[]> {
  const decks = await read('decks', api.decks)
  setList(decks)
  notify()
  return decks
}

export async function loadDeck(id: string): Promise<DeckDetail> {
  try {
    const deck = await read(id, () => api.deck(id))
    putDeck(deck)
    return deck
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) forgetDeck(id)
    throw e
  }
}

export function freshDeck(id: string): DeckDetail | null {
  const found = details.get(id)
  return found && Date.now() - found.at < FRESH_MS ? found.deck : null
}

/** Loads a deck that will probably be opened next. */
export async function prefetchDeck(id: string) {
  if (freshDeck(id)) return
  // The page itself reports the problem if the deck is really opened.
  await loadDeck(id).catch(() => {})
}

// ---- Changing the local copy ----

export function putDeck(deck: DeckDetail, at = Date.now()) {
  const { cards, ...fields } = deck
  const summary: Deck = {
    ...fields,
    card_count: cards.length,
    due_count: cards.filter((card) => card.is_due).length,
  }
  details.set(deck.id, { deck: { ...summary, cards }, at })
  if (list) {
    const known = list.some((d) => d.id === deck.id)
    const next = known ? list.map((d) => (d.id === deck.id ? summary : d)) : [summary, ...list]
    // The same order as the server: newest study date first.
    setList(next.sort((a, b) => b.study_date.localeCompare(a.study_date)))
  }
  notify()
}

export function patchCards(id: string, update: (cards: Card[]) => Card[]) {
  const found = details.get(id)
  if (found) putDeck({ ...found.deck, cards: update(found.deck.cards) }, found.at)
}

export function forgetDeck(id: string) {
  details.delete(id)
  drafts = drafts.filter((draft) => draft.deckId !== id)
  if (list) setList(list.filter((deck) => deck.id !== id))
  notify()
}

// ---- Saving ratings in the background ----

// The ratings of one card are sent one after the other, because each builds on the last.
const reviews = new Map<string, Rating[]>()
const stopped = new Set<string>()

export function saveReview(card: Card, rating: Rating) {
  patchCards(card.deck_id, (cards) =>
    cards.map((c) => (c.id === card.id ? { ...c, is_due: rating === 'again' } : c)),
  )
  const waiting = reviews.get(card.id)
  if (waiting) {
    waiting.push(rating)
    notify()
  } else {
    reviews.set(card.id, [rating])
    void sendReviews(card.id)
  }
}

async function sendReviews(cardId: string) {
  const waiting = reviews.get(cardId)!
  while (waiting.length > 0) {
    try {
      await api.review(cardId, waiting[0])
    } catch (e) {
      // 404: the card was deleted, so there is nothing left to save.
      if (!(e instanceof ApiError && e.status === 404)) {
        stopped.add(cardId)
        notify()
        return
      }
    }
    waiting.shift()
  }
  reviews.delete(cardId)
}

/** How many ratings could not be saved. */
function unsavedReviews() {
  let count = 0
  for (const id of stopped) count += reviews.get(id)?.length ?? 0
  return count
}

export function retryReviews() {
  const ids = [...stopped]
  stopped.clear()
  notify()
  ids.forEach((id) => void sendReviews(id))
}

// ---- Saving new cards in the background ----

let sendingDrafts = false
let lastKey = 0

export function addCard(deckId: string, text: CardText) {
  drafts = [...drafts, { key: ++lastKey, deckId, text, error: '' }]
  notify()
  void sendDrafts()
}

/** One at a time, so the cards keep the order in which they were written. */
async function sendDrafts() {
  if (sendingDrafts) return
  sendingDrafts = true
  let draft: Draft | undefined
  while ((draft = drafts.find((d) => !d.error))) {
    const { key, deckId, text } = draft
    try {
      const card = await api.createCard(deckId, text)
      drafts = drafts.filter((d) => d.key !== key)
      patchCards(deckId, (cards) => [...cards, card])
    } catch (e) {
      const error = errorText(e)
      drafts = drafts.map((d) => (d.key === key ? { ...d, error } : d))
    }
    notify()
  }
  sendingDrafts = false
}

export function retryDraft(key: number) {
  drafts = drafts.map((d) => (d.key === key ? { ...d, error: '' } : d))
  notify()
  void sendDrafts()
}

export function discardDraft(key: number) {
  drafts = drafts.filter((d) => d.key !== key)
  notify()
}

// Requests already on their way survive closing the page; anything else would be lost.
window.addEventListener('beforeunload', (event) => {
  const waiting = [...reviews.values()].some((ratings) => ratings.length > 1)
  if (stopped.size > 0 || waiting || drafts.length > 1 || drafts.some((d) => d.error)) {
    event.preventDefault()
  }
})
