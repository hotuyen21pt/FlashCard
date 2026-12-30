import { useState } from 'react'

const storageKey = (name: string) => `flashcard.${name}`

export function readPref(name: string, fallback: boolean): boolean {
  const saved = localStorage.getItem(storageKey(name))
  return saved === null ? fallback : saved === '1'
}

/** An on/off setting that this device remembers. */
export function usePref(name: string, fallback: boolean) {
  const [value, setValue] = useState(() => readPref(name, fallback))
  const change = (next: boolean) => {
    localStorage.setItem(storageKey(name), next ? '1' : '0')
    setValue(next)
  }
  return [value, change] as const
}
