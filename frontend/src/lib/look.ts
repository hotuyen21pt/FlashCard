// How the app looks on this device: its scenery, and what moves in the background.
// public/theme.js applies the scenery before the first paint.
import { useSyncExternalStore } from 'react'
import { animalOf } from './pets'
import { readPref } from './prefs'

const SKIN_KEY = 'flashcard.skin'

/** The colours are in index.css, under data-skin. The three here are for the preview. */
export const SKINS = [
  { id: 'hills', name: 'Đồi xanh', preview: ['#e8ebe9', '#b5c4b8', '#97ab9b'] },
  { id: 'sakura', name: 'Hoa anh đào', preview: ['#f9eef2', '#e9c5d2', '#d4a3b6'] },
  { id: 'ocean', name: 'Đại dương', preview: ['#deedf0', '#8fbcc9', '#e3d7bb'] },
  { id: 'forest', name: 'Rừng đêm', preview: ['#e5ede5', '#6b8e79', '#3f5e4e'] },
  { id: 'paper', name: 'Giấy cổ điển', preview: ['#eee8dd', '#d0c3ac', '#b1a086'] },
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
  /** Accessories that the user took off. */
  off: (localStorage.getItem('flashcard.wearOff') ?? '').split(' '),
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

export type Festival = 'christmas' | 'tet' | null
/** The first day of each lunar year in Vietnam. */
const TET = [
  '2027-02-06',
  '2028-01-26',
  '2029-02-13',
  '2030-02-02',
  '2031-01-23',
  '2032-02-11',
  '2033-01-31',
  '2034-02-19',
  '2035-02-08',
]
const DAY_MS = 86_400_000

/** What hangs on the bookcase. The day is written as YYYY-MM-DD. */
export function festival(today: string): Festival {
  const day = today.slice(5)
  if (day >= '12-10' || day <= '01-02') return 'christmas'
  const near = TET.some((tet) => {
    const ahead = (Date.parse(tet) - Date.parse(today)) / DAY_MS
    return ahead <= 14 && ahead >= -9
  })
  return near ? 'tet' : null
}

/** What the companion has but does not wear. */
export function toggleWear(id: string) {
  const off = look.off.includes(id) ? look.off.filter((o) => o !== id) : [...look.off, id]
  localStorage.setItem('flashcard.wearOff', off.join(' '))
  update({ off })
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
