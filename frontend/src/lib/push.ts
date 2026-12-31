// Reminders on this device. The browser makes an address; the server sends to it when
// cards are about to be forgotten. public/push.js shows what arrives.
import { api } from './api'

const KEY = 'flashcard.reminders'
const READY_MS = 8000

export interface Hours {
  from: number
  to: number
}
export const DEFAULT_HOURS: Hours = { from: 7, to: 22 }

/** "install": an iPhone only allows it for an app on the home screen. */
export type Support = 'yes' | 'install' | 'no'

export function support(): Support {
  if ('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator) {
    return 'yes'
  }
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || isIpad()
  return apple && !matchMedia('(display-mode: standalone)').matches ? 'install' : 'no'
}
// An iPad says that it is a Mac.
const isIpad = () => /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1

/** Null: reminders are off here. */
export function savedHours(): Hours | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return Number.isInteger(saved?.from) && Number.isInteger(saved?.to)
      ? { from: saved.from, to: saved.to }
      : null
  } catch {
    return null
  }
}

function registration(): Promise<ServiceWorkerRegistration> {
  const late = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('App chưa sẵn sàng nhận thông báo. Hãy tải lại trang rồi thử lại.')),
      READY_MS,
    ),
  )
  return Promise.race([navigator.serviceWorker.ready, late])
}

function toBytes(base64url: string) {
  const text = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0))
}

async function subscribe() {
  const { pushManager } = await registration()
  const existing = await pushManager.getSubscription()
  if (existing) return existing
  const { key } = await api.pushKey()
  try {
    return await pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toBytes(key),
    })
  } catch {
    throw new Error('Trình duyệt này không nhận được thông báo. Hãy thử Chrome hoặc Edge.')
  }
}

async function save(hours: Hours) {
  const subscription = await subscribe()
  const { endpoint, keys } = subscription.toJSON()
  await api.savePush({
    endpoint: endpoint!,
    p256dh: keys!.p256dh,
    auth: keys!.auth,
    from_hour: hours.from,
    to_hour: hours.to,
  })
  localStorage.setItem(KEY, JSON.stringify({ ...hours, endpoint }))
}

/** Call it straight from a press: browsers only ask for permission then. */
export async function turnOn(hours: Hours) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Thông báo đang bị chặn. Hãy cho phép trong phần cài đặt của máy hoặc trình duyệt.'
        : 'Bạn chưa cho phép thông báo.',
    )
  }
  await save(hours)
}

const current = async () =>
  (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription() ?? null

export async function turnOff() {
  const subscription = await current()
  if (subscription) {
    await api.removePush(subscription.endpoint)
    await subscription.unsubscribe()
  }
  localStorage.removeItem(KEY)
}

export async function sendTest() {
  const subscription = await current()
  if (!subscription) throw new Error('Máy này không còn nhận thông báo. Hãy tắt rồi bật lại.')
  await api.testPush(subscription.endpoint)
}

/** Browsers change the address now and then. Call it when the app starts. */
export async function keepReminders() {
  const hours = savedHours()
  if (!hours || support() !== 'yes') return
  if (Notification.permission !== 'granted') return localStorage.removeItem(KEY)
  const known = JSON.parse(localStorage.getItem(KEY)!).endpoint
  if ((await current())?.endpoint !== known) await save(hours)
}
