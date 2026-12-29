import { supabase } from './supabase'

export type Rating = 'again' | 'hard' | 'good' | 'easy'

export interface CardText {
  front: string
  back: string
}

export interface Card extends CardText {
  id: string
  deck_id: string
  due_on: string
  is_due: boolean
}

export interface DeckFields {
  title: string | null
  study_date: string
  front_lang: string
  back_lang: string
}

export interface Deck extends DeckFields {
  id: string
  card_count: number
  due_count: number
}

export interface DeckDetail extends Deck {
  cards: Card[]
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession()
  let response: Response
  try {
    response = await fetch('/api' + path, {
      method,
      headers: {
        Authorization: `Bearer ${data.session?.access_token ?? ''}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.')
  }
  if (response.status === 401) await supabase.auth.signOut({ scope: 'local' })
  if (!response.ok) {
    const detail = await response.json().then(
      (json) => json.detail,
      () => null,
    )
    throw new Error(
      typeof detail === 'string' ? detail : 'Không lưu được. Hãy kiểm tra nội dung rồi thử lại.',
    )
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  decks: () => request<Deck[]>('GET', '/decks'),
  deck: (id: string) => request<DeckDetail>('GET', `/decks/${id}`),
  createDeck: (deck: DeckFields) => request<DeckDetail>('POST', '/decks', deck),
  updateDeck: (id: string, deck: DeckFields) => request<DeckDetail>('PUT', `/decks/${id}`, deck),
  deleteDeck: (id: string) => request<void>('DELETE', `/decks/${id}`),
  createCard: (deckId: string, card: CardText) =>
    request<Card>('POST', `/decks/${deckId}/cards`, card),
  updateCard: (id: string, card: CardText) => request<Card>('PUT', `/cards/${id}`, card),
  deleteCard: (id: string) => request<void>('DELETE', `/cards/${id}`),
  review: (id: string, rating: Rating) => request<Card>('POST', `/cards/${id}/review`, { rating }),
}

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Có lỗi xảy ra. Hãy thử lại.'
