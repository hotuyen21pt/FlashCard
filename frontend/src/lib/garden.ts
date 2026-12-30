// The tree on the hills grows by one step for each day of study on this device.
import { localToday } from './format'

const KEY = 'flashcard.tree'
const REST_AFTER_DAYS = 3

interface Saved {
  days: number
  last: string
}

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (Number.isInteger(saved.days) && saved.days > 0 && typeof saved.last === 'string') {
      return saved
    }
  } catch {
    // Nothing saved yet.
  }
  return { days: 0, last: '' }
}

export function readTree() {
  const { days, last } = load()
  const today = localToday()
  const away = last ? Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000) : 0
  return { days, grewToday: last === today, resting: away > REST_AFTER_DAYS }
}

/** Call after studying. Only the first call of a day makes the tree grow. */
export function waterTree() {
  const { days, last } = load()
  const today = localToday()
  if (last !== today) localStorage.setItem(KEY, JSON.stringify({ days: days + 1, last: today }))
}
