import { getToken, isSignedIn, renewToken } from './account'
import type { WordEntry } from './dictionary'

export type Rating = 'again' | 'hard' | 'good' | 'easy'

export interface CardText {
  front: string
  back: string
  /** Copies from before the dictionary do not have it. */
  entry?: WordEntry | null
}

export interface Card extends CardText {
  id: string
  deck_id: string
  due_on: string
  is_due: boolean
  /** Days between the last two times. Copies from older versions do not have it. */
  interval_days?: number
  /** When a card learned today comes back for a short review. */
  recall_at?: string | null
}

export interface DeckFields {
  title: string | null
  study_date: string
  front_lang: string
  back_lang: string
  /** Places in COLORS and PICTURES. Null: the app picks. */
  color: number | null
  picture: number | null
}

export interface Deck extends DeckFields {
  id: string
  card_count: number
  due_count: number
}

export interface DeckDetail extends Deck {
  cards: Card[]
}

/** The server could not be reached. */
export class OfflineError extends Error {}

let online = navigator.onLine
const connectionListeners = new Set<() => void>()
export const isOnline = () => online
export const onConnectionChange = (listener: () => void) => connectionListeners.add(listener)

function setOnline(next: boolean) {
  if (next === online) return
  online = next
  connectionListeners.forEach((listener) => listener())
}
window.addEventListener('offline', () => setOnline(false))

const TIMEOUT_MS = 20_000

export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const writing = new Set<Promise<unknown>>()
let writes = 0

/** Goes up whenever a change starts or ends. */
export const writeCount = () => writes

export async function writesSettled() {
  while (writing.size > 0) await Promise.allSettled(writing)
}

function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const sent = send<T>(method, path, body)
  if (method === 'GET') return sent
  writes++
  const tracked = sent.finally(() => {
    writes++
    writing.delete(tracked)
  })
  writing.add(tracked)
  return tracked
}

export interface PushDevice {
  endpoint: string
  p256dh: string
  auth: string
  from_hour: number
  to_hour: number
}

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await getToken().catch(() => null)
  // What waits to be saved stays on the device until someone is signed in.
  if (!token && path !== '/health') {
    // Then the app tries again every few seconds.
    if (isSignedIn()) setOnline(false)
    throw new OfflineError('Hãy kiểm tra mạng hoặc đăng nhập lại.')
  }
  let response = await ask(method, path, body, token)
  // The clock of this device may be wrong, so the token seemed good for longer.
  if (response.status === 401) {
    const renewed = await renewToken().catch(() => null)
    if (renewed) response = await ask(method, path, body, renewed)
  }
  return read<T>(response)
}

async function ask(method: string, path: string, body: unknown, token: string | null) {
  try {
    const response = await fetch('/api' + path, {
      method,
      // Lets a change finish even if the page is closed right after it.
      keepalive: method !== 'GET',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    setOnline(true)
    return response
  } catch {
    setOnline(false)
    throw new OfflineError('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.')
  }
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const detail = await response.json().then(
      (json) => json.detail,
      () => null,
    )
    throw new ApiError(
      typeof detail === 'string' ? detail : 'Không lưu được. Hãy kiểm tra nội dung rồi thử lại.',
      response.status,
    )
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  health: () => request<unknown>('GET', '/health'),
  library: () => request<DeckDetail[]>('GET', '/library'),
  decks: () => request<Deck[]>('GET', '/decks'),
  deck: (id: string) => request<DeckDetail>('GET', `/decks/${id}`),
  createDeck: (deck: DeckFields) => request<DeckDetail>('POST', '/decks', deck),
  updateDeck: (id: string, deck: DeckFields) => request<DeckDetail>('PUT', `/decks/${id}`, deck),
  deleteDeck: (id: string) => request<void>('DELETE', `/decks/${id}`),
  // The ids make it safe to send these two again when the answer got lost.
  createCard: (deckId: string, id: string, card: CardText) =>
    request<Card>('POST', `/decks/${deckId}/cards`, { ...card, id }),
  updateCard: (id: string, card: CardText) => request<Card>('PUT', `/cards/${id}`, card),
  deleteCard: (id: string) => request<void>('DELETE', `/cards/${id}`),
  // Not counted as a change: decks and cards do not depend on it.
  progress: () => send<unknown>('GET', '/progress'),
  saveProgress: (deviceId: string, progress: unknown) =>
    send<void>('PUT', `/progress/${deviceId}`, progress),
  pushKey: () => send<{ key: string }>('GET', '/push/key'),
  savePush: (device: PushDevice) => send<void>('PUT', '/push', device),
  removePush: (endpoint: string) => send<void>('POST', '/push/remove', { endpoint }),
  testPush: (endpoint: string) => send<void>('POST', '/push/test', { endpoint }),
  review: (cardId: string, id: string, rating: Rating) =>
    request<Card>('POST', `/cards/${cardId}/review`, { rating, id }),
}

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Có lỗi xảy ra. Hãy thử lại.'
