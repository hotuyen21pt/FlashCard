// The tree on the hills grows by one step for each day of study. This file is the part
// that belongs to this device; progress.ts adds the other devices.
import { localToday } from './format'

const KEY = 'flashcard.tree'
const WEEK = 7

interface Saved {
  days: number
  last: string
  /** The latest days of study, for the row of seven days. */
  recent: string[]
}

export function loadTree(): Saved {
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

/** Call after studying. Only the first call of a day makes the tree grow. */
export function waterTree() {
  const { days, last, recent } = loadTree()
  const today = localToday()
  if (last === today) return
  const next: Saved = { days: days + 1, last: today, recent: [...recent, today].slice(-WEEK) }
  localStorage.setItem(KEY, JSON.stringify(next))
}
