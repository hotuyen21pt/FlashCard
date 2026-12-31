// What was studied: answers per day, the plants of finished decks and the badges.
// Each device keeps its own part and sends it to the server. What the page shows is all
// devices together, so a phone and a computer grow the same garden.
import { useSyncExternalStore } from 'react'
import type { IconName } from '../components/Icon'
import { colorOf, pictureOf, type Cover } from './accent'
import { api } from './api'
import { feedback } from './feedback'
import { localToday } from './format'
import { loadTree, waterTree } from './garden'

const KEY = 'flashcard.progress'
const OTHERS_KEY = 'flashcard.progressOthers'
const DEVICE_KEY = 'flashcard.device'
/** "0" when the server has everything from this device. */
const UNSENT_KEY = 'flashcard.progressUnsent'
/** Keep in step with ProgressIn in backend/app/schemas.py, which takes a few more. */
const KEEP_DAYS = 1000
const SEND_AFTER_MS = 3000
const REST_AFTER_DAYS = 3
const WEEK = 7
/** The times a deck was finished, on different days, for each size of its plant. */
const PLANT_SIZES = [1, 2, 4]

export interface Plant {
  deck_id: string
  /** Places in COLORS and PICTURES. */
  color: number
  picture: number
  times: number
  last: string
}

/** How the user arranged the books. Of all devices, the newest counts. */
export interface Shelf {
  order: string[]
  pinned: string[]
  /** The tier of each book in the order. Empty: they are spread evenly. */
  tiers: number[]
  at: number
}
interface Goal {
  cards: number
  at: number
}
export const GOALS = [10, 20, 30, 50]
const DEFAULT_GOAL = 20

interface Saved {
  /** Answers for each day, as YYYY-MM-DD. */
  log: Record<string, number>
  right: number
  best_combo: number
  plants: Plant[]
  /** The day each badge was earned. */
  badges: Record<string, string>
  shelf?: Shelf
  goal?: Goal
}
/** As it is sent: with the tree of the device. */
interface Sent extends Saved {
  tree_days: number
  tree_last: string | null
}

// ---- The part of each device ----

const count = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)

const ids = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []

/** Damaged or unknown parts are left out. */
function clean(value: unknown): Sent {
  const { log, right, best_combo, plants, badges, tree_days, tree_last } = record(value)
  const shelf = record(record(value).shelf)
  const goal = record(record(value).goal)
  const days = Object.entries(record(log)).map(([day, n]) => [day, count(n)] as const)
  return {
    log: Object.fromEntries(days.filter(([day, n]) => isDay(day) && n > 0)),
    right: count(right),
    best_combo: count(best_combo),
    plants: Array.isArray(plants)
      ? plants.filter((p) => typeof p?.deck_id === 'string' && isDay(p.last))
      : [],
    badges: Object.fromEntries(
      Object.entries(record(badges)).filter((badge): badge is [string, string] => isDay(badge[1])),
    ),
    tree_days: count(tree_days),
    tree_last: isDay(tree_last) ? tree_last : null,
    ...(count(shelf.at) && {
      shelf: {
        order: ids(shelf.order),
        pinned: ids(shelf.pinned),
        tiers: Array.isArray(shelf.tiers) ? shelf.tiers.map(count) : [],
        at: count(shelf.at),
      },
    }),
    ...(count(goal.at) &&
      count(goal.cards) && {
        goal: { cards: count(goal.cards), at: count(goal.at) },
      }),
  }
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage is full or blocked. Studying goes on without it.
  }
}

function own(): Sent {
  const { days, last } = loadTree()
  return { ...clean(read(KEY)), tree_days: days, tree_last: last || null }
}

function others(): Sent[] {
  const saved = read(OTHERS_KEY)
  return Array.isArray(saved) ? saved.map(clean) : []
}

// ---- Between the devices ----

function deviceId() {
  const saved = localStorage.getItem(DEVICE_KEY)
  if (saved) return saved
  const fresh = crypto.randomUUID()
  localStorage.setItem(DEVICE_KEY, fresh)
  return fresh
}

async function send() {
  const mine = own()
  const empty = mine.tree_days === 0 && !mine.shelf && !mine.goal
  if (localStorage.getItem(UNSENT_KEY) === '0' || empty) return
  localStorage.setItem(UNSENT_KEY, '0')
  try {
    await api.saveProgress(deviceId(), mine)
  } catch (e) {
    localStorage.setItem(UNSENT_KEY, '1')
    throw e
  }
}

/** Sends what is new here and fetches the other devices. A failure waits for the next time. */
export async function syncProgress() {
  try {
    await send()
    const rows = await api.progress()
    if (!Array.isArray(rows)) return
    const mine = deviceId()
    write(
      OTHERS_KEY,
      rows.filter((row) => row.device_id !== mine).map((row) => clean(row.data)),
    )
    notify()
  } catch {
    // The page shows what this device knows.
  }
}

let timer = 0
function sendSoon() {
  localStorage.setItem(UNSENT_KEY, '1')
  clearTimeout(timer)
  timer = window.setTimeout(() => send().catch(() => {}), SEND_AFTER_MS)
}

const listeners = new Set<() => void>()
let version = 0
function notify() {
  version++
  listeners.forEach((listener) => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ---- Badges ----

export interface Badge {
  id: string
  icon: IconName
  color: string
  name: string
  how: string
  earned(facts: {
    answers: number
    streak: number
    right: number
    combo: number
    plants: number
    hour: number
  }): boolean
}

export const BADGES: Badge[] = [
  {
    id: 'first',
    icon: 'leaf',
    color: '#2b7a58',
    name: 'Khởi đầu',
    how: 'Trả lời thẻ đầu tiên',
    earned: (f) => f.answers > 0,
  },
  {
    id: 'streak3',
    icon: 'flame',
    color: '#a86608',
    name: '3 ngày liền',
    how: 'Học 3 ngày liên tiếp',
    earned: (f) => f.streak >= 3,
  },
  {
    id: 'streak7',
    icon: 'flame',
    color: '#c8434d',
    name: '7 ngày liền',
    how: 'Học 7 ngày liên tiếp',
    earned: (f) => f.streak >= 7,
  },
  {
    id: 'streak30',
    icon: 'flame',
    color: '#6b4fb3',
    name: '30 ngày liền',
    how: 'Học 30 ngày liên tiếp',
    earned: (f) => f.streak >= 30,
  },
  {
    id: 'right100',
    icon: 'star',
    color: '#2f66b0',
    name: '100 lần nhớ',
    how: 'Nhớ đúng 100 lượt',
    earned: (f) => f.right >= 100,
  },
  {
    id: 'right500',
    icon: 'star',
    color: '#6b4fb3',
    name: '500 lần nhớ',
    how: 'Nhớ đúng 500 lượt',
    earned: (f) => f.right >= 500,
  },
  {
    id: 'combo10',
    icon: 'bolt',
    color: '#a86608',
    name: 'Đang vào đà',
    how: 'Đúng 10 thẻ liên tiếp',
    earned: (f) => f.combo >= 10,
  },
  {
    id: 'combo25',
    icon: 'bolt',
    color: '#c8434d',
    name: 'Không gì cản nổi',
    how: 'Đúng 25 thẻ liên tiếp',
    earned: (f) => f.combo >= 25,
  },
  {
    id: 'garden3',
    icon: 'flower',
    color: '#2b7a58',
    name: 'Người làm vườn',
    how: 'Học xong 3 bộ thẻ',
    earned: (f) => f.plants >= 3,
  },
  {
    id: 'early',
    icon: 'sun',
    color: '#a86608',
    name: 'Chim sớm',
    how: 'Học trước 7 giờ sáng',
    earned: (f) => f.hour >= 4 && f.hour < 7,
  },
  {
    id: 'late',
    icon: 'moon',
    color: '#2f66b0',
    name: 'Cú đêm',
    how: 'Học sau 10 giờ tối',
    earned: (f) => f.hour >= 22,
  },
]

/** Days in a row up to today. A day that is not over yet does not break the row. */
function streakOf(studied: (day: string) => boolean) {
  let days = 0
  for (let ago = studied(localToday()) ? 0 : 1; studied(localToday(-ago)); ago++) days++
  return days
}

/** The longest row of days, also when it is over. */
function longestStreak(days: string[]) {
  let longest = 0
  let row = 0
  let before = NaN
  for (const day of days.sort()) {
    const now = Date.parse(day) / 86_400_000
    row = now === before + 1 ? row + 1 : 1
    longest = Math.max(longest, row)
    before = now
  }
  return longest
}

// ---- What the companion may wear ----

/** The first ones are for everybody, the others for studying that many days in a row.
    Only one thing fits in each spot; the later one in this list is the better one. */
export const WEARS = [
  { id: 'bell', name: 'Chuông', days: 0, spot: 'neck' },
  { id: 'bow', name: 'Nơ', days: 0, spot: 'neck' },
  { id: 'flower', name: 'Hoa cài', days: 0, spot: 'head' },
  { id: 'scarf', name: 'Khăn', days: 3, spot: 'neck' },
  { id: 'hat', name: 'Mũ', days: 7, spot: 'head' },
  { id: 'glasses', name: 'Kính', days: 14, spot: 'eyes' },
  { id: 'crown', name: 'Vương miện', days: 30, spot: 'head' },
] as const
export type Wear = (typeof WEARS)[number]['id']

// ---- Good news, for the message on the page ----

export interface News {
  id: string
  icon: IconName
  color: string
  kind: string
  name: string
}
let news: News[] = []
function setNews(next: News[]) {
  news = next
  notify()
}
export const useNews = () => useSyncExternalStore(subscribe, () => news[0] as News | undefined)
export const dismissNews = () => setNews(news.slice(1))

/** Saves this device's part, and gives the badges that all devices together have earned. */
function save(progress: Saved) {
  write(KEY, progress)
  const all = readProgress()
  const facts = {
    answers: all.answers,
    streak: all.streak,
    right: all.right,
    combo: all.best_combo,
    plants: all.plants.length,
    hour: new Date().getHours(),
  }
  const fresh = BADGES.filter((badge) => !all.badges[badge.id] && badge.earned(facts))
  if (fresh.length > 0) {
    for (const badge of fresh) progress.badges[badge.id] = localToday()
    write(KEY, progress)
    feedback.badge()
    setNews([...news, ...fresh.map((badge) => ({ ...badge, kind: 'Huy hiệu mới' }))])
  }
  notify()
  sendSoon()
}

// ---- For the pages ----

/**
 * Call after each answer. The combo is how many were right in a row, with this one.
 * Returns what takes the answer back; badges stay.
 */
export function recordAnswer(right: boolean, combo = 0) {
  const before = readProgress()
  waterTree()
  const progress = own()
  const today = localToday()
  const bestCombo = progress.best_combo
  const oldest = localToday(-KEEP_DAYS)
  const kept = Object.entries(progress.log).filter(([day]) => day > oldest)
  progress.log = { ...Object.fromEntries(kept), [today]: (progress.log[today] ?? 0) + 1 }
  if (right) progress.right++
  progress.best_combo = Math.max(progress.best_combo, combo)
  save(progress)

  const { goal, today: answers, longest } = readProgress()
  if (before.today < goal && answers >= goal) {
    feedback.badge()
    setNews([
      ...news,
      {
        id: 'goal',
        icon: 'flag',
        color: '#2b7a58',
        kind: `${goal} thẻ hôm nay`,
        name: 'Đạt mục tiêu',
      },
    ])
  }
  const gift = WEARS.find(({ days }) => before.longest < days && longest >= days)
  if (gift) {
    const name = `${gift.name} cho bạn đồng hành`
    setNews([...news, { id: gift.id, icon: 'gift', color: '#6b4fb3', kind: 'Quà mới', name }])
  }

  return () => {
    const now = own()
    const left = (now.log[today] ?? 0) - 1
    if (left > 0) now.log[today] = left
    else delete now.log[today]
    if (right) now.right = Math.max(0, now.right - 1)
    now.best_combo = bestCombo
    write(KEY, now)
    notify()
    sendSoon()
  }
}

/** Newer than what any device has, also when their clocks differ. */
const after = (known?: { at: number }) => Math.max(Date.now(), (known?.at ?? 0) + 1)
const newest = <T extends { at: number }>(all: (T | undefined)[]) =>
  all.reduce((a, b) => (b && (!a || b.at > a.at) ? b : a), undefined)

export function saveShelf(order: string[], pinned: string[], tiers: number[] = []) {
  const at = after(newest([own(), ...others()].map((device) => device.shelf)))
  write(KEY, {
    ...own(),
    shelf: {
      order: order.slice(0, 500),
      pinned: pinned.slice(0, 500),
      tiers: tiers.slice(0, 500),
      at,
    },
  })
  notify()
  sendSoon()
}

export function saveGoal(cards: number) {
  const at = after(newest([own(), ...others()].map((device) => device.goal)))
  write(KEY, { ...own(), goal: { cards, at } })
  notify()
  sendSoon()
}

/** Plants a flower for a finished deck. It grows once a day at most. */
export function recordFinish(deck: Cover) {
  const progress = own()
  const today = localToday()
  const old = progress.plants.find((plant) => plant.deck_id === deck.id)
  if (old?.last === today) return
  const plant = {
    deck_id: deck.id,
    color: colorOf(deck),
    picture: pictureOf(deck),
    times: (old?.times ?? 0) + 1,
    last: today,
  }
  progress.plants = [...progress.plants.filter((p) => p !== old), plant]
  save(progress)
}

/** 0 is a sprout, 2 is in full bloom. */
export const plantSize = (plant: Plant) => PLANT_SIZES.findLastIndex((from) => plant.times >= from)

/** All devices together. */
export function readProgress() {
  const devices = [own(), ...others()]
  const log: Record<string, number> = {}
  const badges: Record<string, string> = {}
  const plants = new Map<string, Plant>()
  for (const device of devices) {
    for (const [day, n] of Object.entries(device.log)) log[day] = (log[day] ?? 0) + n
    for (const [id, day] of Object.entries(device.badges)) {
      if (!badges[id] || day < badges[id]) badges[id] = day
    }
    for (const plant of device.plants) {
      const known = plants.get(plant.deck_id)
      const [older, newer] = known && known.last > plant.last ? [plant, known] : [known, plant]
      const times = newer.times + (older?.times ?? 0)
      plants.set(plant.deck_id, { ...newer, times })
    }
  }
  // Versions before this log kept only these days, without the number of answers.
  for (const day of [...loadTree().recent, ...devices.map((device) => device.tree_last)]) {
    if (day) log[day] ??= 1
  }
  const answersOn = (day: string) => log[day] ?? 0

  const today = localToday()
  const studied = Object.keys(log)
  const last = studied.reduce((latest, day) => (day > latest ? day : latest), '')
  const away = last ? Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000) : 0
  return {
    answersOn,
    today: answersOn(today),
    yesterday: answersOn(localToday(-1)),
    goal: newest(devices.map((device) => device.goal))?.cards ?? DEFAULT_GOAL,
    shelf: newest(devices.map((device) => device.shelf)),
    longest: longestStreak(studied),
    /** Days since the last study. */
    away,
    badges,
    plants: [...plants.values()],
    answers: Object.values(log).reduce((sum, n) => sum + n, 0),
    right: devices.reduce((sum, device) => sum + device.right, 0),
    best_combo: Math.max(...devices.map((device) => device.best_combo)),
    streak: streakOf((day) => answersOn(day) > 0),
    tree: {
      days: Math.max(studied.length, ...devices.map((device) => device.tree_days)),
      week: Array.from({ length: WEEK }, (_, i) => localToday(i - WEEK + 1)).map((date) => ({
        date,
        studied: answersOn(date) > 0,
      })),
      grewToday: last === today,
      resting: away > REST_AFTER_DAYS,
    },
  }
}

let longest = { version: -1, days: 0 }
/** For the companion, which is drawn often: this only counts again after a change. */
export const useLongest = () =>
  useSyncExternalStore(subscribe, () => {
    if (longest.version !== version) longest = { version, days: readProgress().longest }
    return longest.days
  })

export function useProgress() {
  useSyncExternalStore(subscribe, () => version)
  return readProgress()
}
