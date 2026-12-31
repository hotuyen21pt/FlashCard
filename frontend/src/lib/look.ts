// How the app looks on this device: its scenery, and what moves in the background.
// public/theme.js applies the scenery before the first paint.
import { useSyncExternalStore } from 'react'
import { animalOf } from './pets'
import { readPref } from './prefs'

const SKIN_KEY = 'flashcard.skin'

/** The colours are in index.css, under data-skin. The three here are for the preview. */
export const SKINS = [
  { id: 'hills', name: 'Đồi xanh', preview: ['#dcedf7', '#a0d0b2', '#7dba93'] },
  { id: 'sakura', name: 'Hoa anh đào', preview: ['#fdeaf1', '#f5b9cf', '#e493b3'] },
  { id: 'ocean', name: 'Đại dương', preview: ['#d8f1f6', '#7cc7dc', '#f0dcae'] },
  { id: 'forest', name: 'Rừng đêm', preview: ['#e3f0e2', '#5f9a76', '#34694e'] },
  { id: 'paper', name: 'Giấy cổ điển', preview: ['#f4ead7', '#dcc7a0', '#c0a377'] },
]

function readSkin() {
  const saved = localStorage.getItem(SKIN_KEY)
  return SKINS.some((skin) => skin.id === saved) ? saved! : 'hills'
}

let look = {
  skin: readSkin(),
  /** Petals, leaves or snow. */
  weather: readPref('weather', true),
  /** Whether an animal keeps the user company, and which one. */
  cat: readPref('cat', true),
  animal: animalOf(localStorage.getItem('flashcard.animal') ?? ''),
}
const listeners = new Set<() => void>()
function update(change: Partial<typeof look>) {
  look = { ...look, ...change }
  listeners.forEach((listener) => listener())
}

export const useLook = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => look,
  )

export function setWeather(on: boolean) {
  localStorage.setItem('flashcard.weather', on ? '1' : '0')
  update({ weather: on })
}

/** Null for no animal at all. */
export function setAnimal(id: string | null) {
  localStorage.setItem('flashcard.cat', id ? '1' : '0')
  if (id) localStorage.setItem('flashcard.animal', id)
  update(id ? { cat: true, animal: animalOf(id) } : { cat: false })
}

/** The new look spreads out from the button that was pressed. */
export function reveal(from: Element, swap: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    swap()
    return
  }
  const root = document.documentElement
  const box = from.getBoundingClientRect()
  root.style.setProperty('--reveal-x', `${box.left + box.width / 2}px`)
  root.style.setProperty('--reveal-y', `${box.top + box.height / 2}px`)
  root.dataset.revealing = ''
  document.startViewTransition(swap).finished.finally(() => delete root.dataset.revealing)
}

export function setSkin(skin: string, from: Element) {
  localStorage.setItem(SKIN_KEY, skin)
  update({ skin })
  reveal(from, () => (document.documentElement.dataset.skin = skin))
}

// ---- What the clock and the calendar say ----

export type PartOfDay = 'dawn' | 'day' | 'dusk' | 'night'

export function partOfDay(hour = new Date().getHours()): PartOfDay {
  if (hour >= 5 && hour < 8) return 'dawn'
  if (hour >= 8 && hour < 17) return 'day'
  if (hour >= 17 && hour < 19) return 'dusk'
  return 'night'
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'

/** Seasons as in the north of Vietnam. */
export function season(month = new Date().getMonth() + 1): Season {
  if (month >= 2 && month <= 4) return 'spring'
  if (month >= 5 && month <= 7) return 'summer'
  if (month >= 8 && month <= 10) return 'autumn'
  return 'winter'
}
