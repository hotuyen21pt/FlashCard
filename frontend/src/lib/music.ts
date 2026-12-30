import { useSyncExternalStore } from 'react'
import { createBand, stepTime } from './lofi'

const VOLUME_KEY = 'flashcard.volume'
/** Browsers slow timers in hidden tabs, so notes are queued well ahead. */
const AHEAD_SECONDS = 1.6
const TICK_MS = 200

const saved = parseFloat(localStorage.getItem(VOLUME_KEY) ?? '')
let state = { playing: false, volume: saved >= 0 && saved <= 1 ? saved : 0.5 }
let ctx: AudioContext | null = null
let master: GainNode | null = null
let timer = 0
let duckLevel = 1
const listeners = new Set<() => void>()

function update(change: Partial<typeof state>) {
  state = { ...state, ...change }
  // Hearing is not linear; squaring makes the slider feel even.
  if (ctx && master) {
    master.gain.setTargetAtTime(state.volume ** 2 * duckLevel, ctx.currentTime, 0.12)
  }
  listeners.forEach((listener) => listener())
}

function start() {
  if (!ctx) {
    ctx = new AudioContext()
    master = new GainNode(ctx, { gain: 0 })
    master.connect(ctx.destination)
    const playStep = createBand(ctx, master)
    const origin = ctx.currentTime + 0.1
    let step = 0
    // The clock stops while the context is suspended, so pausing keeps the place.
    const tick = () => {
      while (origin + stepTime(step) < ctx!.currentTime + AHEAD_SECONDS) {
        playStep(step, origin + stepTime(step))
        step++
      }
    }
    tick()
    timer = window.setInterval(tick, TICK_MS)
  }
  void ctx.resume()
  update({ playing: true })
}

export const music = {
  toggle() {
    if (!state.playing) return start()
    void ctx?.suspend()
    update({ playing: false })
  },
  setVolume(volume: number) {
    localStorage.setItem(VOLUME_KEY, String(volume))
    update({ volume })
  },
  /** Lowers the music while a card is read aloud (0.2) or the mic is open (0). */
  duck(level: number) {
    duckLevel = level
    update({})
  },
}

export const useMusic = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

// Without this, every hot reload in development would add another band.
import.meta.hot?.dispose(() => {
  clearInterval(timer)
  void ctx?.close()
})
