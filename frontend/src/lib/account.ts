// Who is signed in. Supabase Auth keeps the passwords and gives out short-lived tokens;
// the API checks them. The rest of the app only needs a name and a token.
import { AuthClient, type Session } from '@supabase/auth-js'
import { useSyncExternalStore } from 'react'

const SERVICE = import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '') + '/auth/v1'
// The publishable key is meant for the browser. It opens no table: see the migrations.
const HEADERS = { apikey: import.meta.env.VITE_SUPABASE_KEY }
const SESSION_KEY = 'flashcard.session'
const OWNER_KEY = 'flashcard.owner'
/** What belongs to a person. The look, the volume and so on belong to the device. */
const PERSONAL =
  /^flashcard\.(decks$|deck\.|send\.|device$|progress|tree$|dusty$|dictation$|reminders$)/
const EXPIRES_SOON_S = 30
/** The library itself tries for half a minute. */
const RENEW_MS = 8000

export interface Account {
  id: string
  email: string
}

export const auth = new AuthClient({
  url: SERVICE,
  headers: HEADERS,
  storageKey: SESSION_KEY,
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: true,
  flowType: 'pkce',
})

const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function readOwner(): Account | null {
  try {
    const saved = JSON.parse(localStorage.getItem(OWNER_KEY) ?? 'null')
    return typeof saved?.id === 'string' ? saved : null
  } catch {
    return null
  }
}

const hasSession = () => localStorage.getItem(SESSION_KEY) !== null

/** Whose data this page has in memory. */
const loadedFor = readOwner()
// Without a connection the token cannot be renewed, but studying goes on.
let account = hasSession() ? loadedFor : null
let session: Session | null = null

export const isSignedIn = () => account !== null
export const useAccount = () => useSyncExternalStore(subscribe, () => account)

function change(next: Account | null) {
  account = next
  listeners.forEach((listener) => listener())
}

function forgetPerson() {
  for (const key of Object.keys(localStorage)) if (PERSONAL.test(key)) localStorage.removeItem(key)
}

auth.onAuthStateChange((_event, next) => {
  session = next
  if (!next) {
    // It may only be out of date; then it is renewed when there is a connection.
    if (!hasSession()) change(null)
    return
  }
  const { id, email = '' } = next.user
  // ASVS 14.3.1: nothing of one person stays for the next one. What was on the device
  // before there were accounts belongs to the first person who signs in.
  const before = readOwner()
  if (before && before.id !== id) forgetPerson()
  localStorage.setItem(OWNER_KEY, JSON.stringify({ id, email }))
  if (loadedFor && loadedFor.id !== id) location.replace('/')
  else if (account?.id !== id) change({ id, email })
})

/** Null: nobody is signed in, or the token could not be renewed. */
export async function getToken(): Promise<string | null> {
  if ((session?.expires_at ?? 0) - Date.now() / 1000 > EXPIRES_SOON_S) return session!.access_token
  if (!navigator.onLine) return null
  const late = new Promise<null>((resolve) => setTimeout(resolve, RENEW_MS, null))
  const renewed = auth.getSession().then(({ data }) => data.session?.access_token ?? null)
  return Promise.race([renewed, late])
}

/** After the server refused a token. */
export async function renewToken(): Promise<string | null> {
  const { data } = await auth.refreshSession()
  return data.session?.access_token ?? null
}

/** Also removes this person's data from the device. */
export async function signOut() {
  await auth.signOut({ scope: 'local' }).catch(() => {})
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(OWNER_KEY)
  forgetPerson()
  location.replace('/')
}

/** Google shows only when it was set up in Supabase. */
export async function hasGoogle(): Promise<boolean> {
  const response = await fetch(SERVICE + '/settings', { headers: HEADERS })
  return (await response.json()).external?.google === true
}

export const signInWithGoogle = () =>
  auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + '/', queryParams: { prompt: 'select_account' } },
  })
