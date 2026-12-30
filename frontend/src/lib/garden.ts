// The tree on the hills grows by one step for each day of study on this device.
import { localToday } from './format'

const KEY = 'flashcard.tree'
const REST_AFTER_DAYS = 3
const WEEK = 7

interface Saved {
  days: number
  last: string
  /** The latest days of study, for the row of seven days. */
  recent: string[]
}

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (Number.isInteger(saved.days) && saved.days > 0 && typeof saved.last === 'string') {
      const { days, last } = saved
      // Earlier versions kept only the last day.
      return { days, last, recent: Array.isArray(saved.recent) ? saved.recent : [last] }
    }
  } catch {
    // Nothing saved yet.
  }
  return { days: 0, last: '', recent: [] }
}

export function readTree() {
  const { days, last, recent } = load()
  const today = localToday()
  const away = last ? Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000) : 0
  const week = Array.from({ length: WEEK }, (_, i) => localToday(i - WEEK + 1)).map((date) => ({
    date,
    studied: recent.includes(date),
  }))
  return { days, week, grewToday: last === today, resting: away > REST_AFTER_DAYS }
}

/** Call after studying. Only the first call of a day makes the tree grow. */
export function waterTree() {
  const { days, last, recent } = load()
  const today = localToday()
  if (last === today) return
  const next: Saved = { days: days + 1, last: today, recent: [...recent, today].slice(-WEEK) }
  localStorage.setItem(KEY, JSON.stringify(next))
}
