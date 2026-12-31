// What the app knows about decks. It is kept on the device, so pages show it at once
// and studying works without a connection. The server's answer replaces it when it
// arrives. Ratings and new cards wait in an outbox until the server has them.
import { useSyncExternalStore } from 'react'
import {
  api,
  ApiError,
  errorText,
  isOnline,
  OfflineError,
  onConnectionChange,
  writeCount,
  writesSettled,
  type Card,
  type CardText,
  type Deck,
  type DeckDetail,
  type Rating,
} from './api'
import { localToday } from './format'

const LIST_KEY = 'flashcard.decks'
const DECK_KEY = 'flashcard.deck.'
const OUTBOX_KEY = 'flashcard.send.'
/** A study session may start from a copy this recent without asking the server. */
const FRESH_MS = 5 * 60_000
const PROBE_MS = 15_000

interface Waiting {
  /** Lets the server recognise something that is sent twice. */
  id: string
  at: number
  deckId: string
  error: string
}
/** A new card that the server does not have yet. */
export interface Draft extends Waiting {
  text: CardText
}
interface Review extends Waiting {
  cardId: string
  rating: Rating
}
type Item = Draft | Review
const isDraft = (item: Item): item is Draft => 'text' in item

const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ---- The copy on this device ----

function readSaved<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    // Storage is full or blocked. The app still works while it has a connection.
    return false
  }
}

function erase(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage is blocked, so nothing was kept.
  }
}

function savedKeys(prefix: string) {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix))
  } catch {
    return []
  }
}

/** Cards become due while the app is open or closed. */
function current(deck: DeckDetail): DeckDetail {
  const now = Date.now()
  const cards = deck.cards.map((card) => {
    const recalled = !!card.recall_at && Date.parse(card.recall_at) <= now
    return { ...card, is_due: card.due_on <= localToday() || recalled }
  })
  return { ...deck, ...summaryOf({ ...deck, cards }), cards }
}

function summaryOf({ cards, ...fields }: DeckDetail): Deck {
  return {
    ...fields,
    card_count: cards.length,
    due_count: cards.filter((card) => card.is_due).length,
  }
}

const details = new Map<string, { deck: DeckDetail; at: number }>()
for (const key of savedKeys(DECK_KEY)) {
  const deck = readSaved<DeckDetail>(key)
  if (!Array.isArray(deck?.cards)) continue
  details.set(deck.id, { deck: current(deck), at: 0 })
}

let list = savedList()
function savedList(): Deck[] | null {
  const saved = readSaved<Deck[]>(LIST_KEY)
  if (!Array.isArray(saved)) return null
  return saved.map((deck) => {
    const known = details.get(deck.id)
    return known ? summaryOf(known.deck) : deck
  })
}

function setList(decks: Deck[]) {
  list = decks
  save(LIST_KEY, decks)
}

function remember(deck: DeckDetail, at: number) {
  const full = { ...deck, ...summaryOf(deck) }
  details.set(deck.id, { deck: full, at })
  save(DECK_KEY + deck.id, full)
}

function drop(id: string) {
  details.delete(id)
  erase(DECK_KEY + id)
}

// ---- For the pages ----

export const useDecks = () => useSyncExternalStore(subscribe, () => list)
export const useDeck = (id: string) =>
  useSyncExternalStore(subscribe, () => details.get(id)?.deck ?? null)
export const useDrafts = () => useSyncExternalStore(subscribe, () => drafts)
export const useOnline = () => useSyncExternalStore(subscribe, isOnline)
export const useWaitingCount = () => useSyncExternalStore(subscribe, () => outbox.length)
/** Ratings that the server refused. Those that wait for a connection are no problem. */
export const useFailedReviews = () =>
  useSyncExternalStore(
    subscribe,
    () => outbox.filter((item) => !isDraft(item) && item.error).length,
  )

/** The latest rating, while it can still be taken back. */
export const useHeldReview = () => useSyncExternalStore(subscribe, () => held)

export const hasDecks = () => list !== null
export const knownDeck = (id: string) => details.get(id)?.deck ?? null

/** Offline, any copy is the best there is. */
export function freshDeck(id: string): DeckDetail | null {
  const found = details.get(id)
  const usable = found && (!isOnline() || Date.now() - found.at < FRESH_MS)
  return usable ? current(found.deck) : null
}

/** False when the page can go on with its own copy; the app says elsewhere that it is offline. */
export const isProblem = (error: unknown, hasCopy: boolean) =>
  !(error instanceof OfflineError && hasCopy)

// ---- Reading from the server ----

const loading = new Map<string, Promise<unknown>>()

/** An answer that crossed a change made here is out of date: ask again. */
function read<T>(key: string, get: () => Promise<T>): Promise<T> {
  async function run() {
    for (;;) {
      // The answer must know every rating.
      held = null
      await sendOutbox()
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

export async function loadDecks() {
  setList(await read('decks', api.decks))
  notify()
}

/** Loads every deck with its cards, for opening them at once and for studying offline. */
export async function loadLibrary() {
  if (list?.every((deck) => freshDeck(deck.id))) return
  const decks = await read('library', api.library)
  const ids = new Set(decks.map((deck) => deck.id))
  for (const id of [...details.keys()]) if (!ids.has(id)) drop(id)
  for (const deck of decks) remember(deck, Date.now())
  setList(decks.map(summaryOf))
  notify()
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

// ---- Changing the local copy ----

export function putDeck(deck: DeckDetail, at = Date.now()) {
  remember(deck, at)
  const summary = summaryOf(deck)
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
  drop(id)
  outbox.filter((item) => item.deckId === id).forEach(remove)
  if (list) setList(list.filter((deck) => deck.id !== id))
  notify()
}

// ---- The outbox ----

let outbox: Item[] = savedKeys(OUTBOX_KEY)
  .map((key) => readSaved<Item>(key))
  .filter((item) => item !== null)
  .sort((a, b) => a.at - b.at)
let drafts: Draft[] = outbox.filter(isDraft)
/** The id of a rating that waits, so that the user can take it back. */
let held: string | null = null
/** What is in storage too, where another tab can see it and send it first. */
const stored = new Set(outbox.map((item) => item.id))

function setOutbox(next: Item[]) {
  outbox = next
  drafts = next.filter(isDraft)
}

function put(item: Item) {
  setOutbox([...outbox, item])
  // One entry each, so that two open tabs do not overwrite each other's.
  if (save(OUTBOX_KEY + item.id, item)) stored.add(item.id)
  notify()
  void sendOutbox()
}

function remove({ id }: Item) {
  setOutbox(outbox.filter((item) => item.id !== id))
  erase(OUTBOX_KEY + id)
}

function setError(id: string, error: string) {
  setOutbox(outbox.map((item) => (item.id === id ? { ...item, error } : item)))
  notify()
}

// The ratings of one card build on each other, and new cards keep the order in which
// they were written. Things in different lanes can be sent at the same time.
const laneOf = (item: Item) => (isDraft(item) ? item.deckId : item.cardId)
const lanes = new Map<string, Promise<void>>()

/** Sends what is waiting. Resolves when everything is sent or has to wait longer. */
async function sendOutbox() {
  for (const lane of new Set(outbox.map(laneOf))) {
    if (lanes.has(lane)) continue
    // One tab at a time.
    const sending = navigator.locks.request(OUTBOX_KEY + lane, () => sendLane(lane))
    lanes.set(
      lane,
      sending.finally(() => lanes.delete(lane)),
    )
  }
  await Promise.all(lanes.values())
}

async function sendLane(lane: string) {
  // A refused card does not hold up the next one. A refused rating does.
  const next = () =>
    outbox.find((i) => i.id !== held && laneOf(i) === lane && !(isDraft(i) && i.error))
  let item: Item | undefined
  while ((item = next()) && !item.error) {
    try {
      const sentElsewhere = stored.has(item.id) && !readSaved(OUTBOX_KEY + item.id)
      if (!sentElsewhere) await (isDraft(item) ? sendDraft(item) : sendReview(item))
    } catch (e) {
      if (e instanceof OfflineError) return
      // 404: the deck or the card was deleted, so there is nothing left to save.
      if (!(e instanceof ApiError && e.status === 404)) {
        setError(item.id, errorText(e))
        continue
      }
    }
    remove(item)
    notify()
  }
}

async function sendDraft({ id, deckId, text }: Draft) {
  const card = await api.createCard(deckId, id, text)
  patchCards(deckId, (cards) => [...cards.filter((c) => c.id !== card.id), card])
}

async function sendReview({ id, cardId, deckId, rating }: Review) {
  const { due_on, is_due, interval_days, recall_at } = await api.review(cardId, id, rating)
  const isLast = outbox.filter((item) => laneOf(item) === cardId).length === 1
  if (isLast) {
    patchCards(deckId, (cards) =>
      cards.map((c) => (c.id === cardId ? { ...c, due_on, is_due, interval_days, recall_at } : c)),
    )
  }
}

const waiting = (deckId: string): Waiting => ({
  id: crypto.randomUUID(),
  at: Date.now(),
  deckId,
  error: '',
})

/** It is sent when the next one comes or the page is left. Returns its id for undoReview. */
export function saveReview(card: Card, rating: Rating) {
  const again = rating === 'again'
  // Until the server answers with the real date.
  const due_on = localToday(again ? 0 : 1)
  patchCards(card.deck_id, (cards) =>
    cards.map((c) =>
      c.id === card.id
        ? {
            ...c,
            due_on,
            is_due: again,
            recall_at: null,
            interval_days: again ? 0 : Math.max(1, c.interval_days ?? 0),
          }
        : c,
    ),
  )
  const item = { ...waiting(card.deck_id), cardId: card.id, rating }
  held = item.id
  put(item)
  return item.id
}

export function releaseReview() {
  if (!held) return
  held = null
  notify()
  void sendOutbox()
}

/** Before signing out. Returns how many changes are still only on this device. */
export async function sendWaiting() {
  held = null
  await sendOutbox()
  return outbox.length
}

/** False when it was sent already. The card is as it was before the rating. */
export function undoReview(id: string, card: Card) {
  const item = outbox.find((i) => i.id === id)
  if (held !== id || !item) return false
  held = null
  remove(item)
  const { due_on, is_due, interval_days, recall_at } = card
  patchCards(card.deck_id, (cards) =>
    cards.map((c) => (c.id === card.id ? { ...c, due_on, is_due, interval_days, recall_at } : c)),
  )
  return true
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') releaseReview()
})

/** Many at once. They are sent one after the other. */
export function addCards(deckId: string, texts: CardText[]) {
  const at = Date.now()
  const items = texts.map((text, i) => ({ ...waiting(deckId), at: at + i, text }))
  setOutbox([...outbox, ...items])
  for (const item of items) if (save(OUTBOX_KEY + item.id, item)) stored.add(item.id)
  notify()
  void sendOutbox()
}

export const addCard = (deckId: string, text: CardText) => put({ ...waiting(deckId), text })

export function retryReviews() {
  setOutbox(outbox.map((item) => (isDraft(item) ? item : { ...item, error: '' })))
  notify()
  void sendOutbox()
}

export function retryDraft(id: string) {
  setError(id, '')
  void sendOutbox()
}

export function discardDraft(draft: Draft) {
  remove(draft)
  notify()
}

// ---- Coming back online ----

let probe = 0
function followConnection() {
  clearInterval(probe)
  if (isOnline()) {
    // Reading sends the outbox first.
    loadDecks()
      .then(loadLibrary)
      .catch(() => {})
  } else {
    probe = window.setInterval(checkConnection, PROBE_MS)
  }
  notify()
}
const checkConnection = () => void api.health().catch(() => {})

onConnectionChange(followConnection)
window.addEventListener('online', checkConnection)
if (!isOnline()) followConnection()
void sendOutbox()
