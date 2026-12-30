import type { DeckFields } from './api'

/** Today in the user's own time zone, plus some days, as YYYY-MM-DD. */
export function localToday(plusDays = 0): string {
  const now = new Date()
  now.setDate(now.getDate() + plusDays)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}

export const deckName = (deck: Pick<DeckFields, 'title' | 'study_date'>) =>
  deck.title ?? `Thẻ ngày ${formatDate(deck.study_date)}`
