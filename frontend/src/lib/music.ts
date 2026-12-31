import { useSyncExternalStore } from 'react'
import { createScene, SCENES, type Scene } from './ambience'
import { createBand, stepTime } from './lofi'

const VOLUME_KEY = 'flashcard.volume'
const SOUNDS_KEY = 'flashcard.sounds'
export type Sound = 'lofi' | Scene
export const SOUNDS: { id: Sound; name: string }[] = [{ id: 'lofi', name: 'Nhạc lo-fi' }, ...SCENES]
/** The music stays in front. */
const LEVELS: Record<Sound, number> = { lofi: 1, rain: 0.8, cafe: 0.8, fire: 0.9 }
/** Browsers slow timers in hidden tabs, so notes are queued well ahead. */
const AHEAD_SECONDS = 1.6
const TICK_MS = 200

const saved = parseFloat(localStorage.getItem(VOLUME_KEY) ?? '')
const chosen = (localStorage.getItem(SOUNDS_KEY) ?? 'lofi').split(' ')
let state = {
  playing: false,
  volume: saved >= 0 && saved <= 1 ? saved : 0.5,
  sounds: SOUNDS.map(({ id }) => id).filter((id) => chosen.includes(id)),
}
if (state.sounds.length === 0) state.sounds = ['lofi']
let ctx: AudioContext | null = null
let master: GainNode | null = null
let timer = 0
const gains = new Map<Sound, GainNode>()
let duckLevel = 1
const listeners = new Set<() => void>()

function update(change: Partial<typeof state>) {
  state = { ...state, ...change }
  // Hearing is not linear; squaring makes the slider feel even.
  if (ctx && master) {
    master.gain.setTargetAtTime(state.volume ** 2 * duckLevel, ctx.currentTime, 0.12)
  }
  if (ctx) {
    for (const [sound, gain] of gains) {
      const level = state.sounds.includes(sound) ? LEVELS[sound] : 0
      gain.gain.setTargetAtTime(level, ctx.currentTime, 0.25)
    }
  }
  listeners.forEach((listener) => listener())
}

/** Its own volume for each sound. They are made when they are first wanted. */
function prepare() {
  for (const sound of state.sounds) {
    if (gains.has(sound)) continue
    const gain = new GainNode(ctx!, { gain: 0 })
    gain.connect(master!)
    gains.set(sound, gain)
    if (sound === 'lofi') startBand(gain)
    else createScene(sound, ctx!, gain)
  }
}

function startBand(out: AudioNode) {
  const playStep = createBand(ctx!, out)
  const origin = ctx!.currentTime + 0.1
  let step = 0
  // The clock stops while the context is suspended, so pausing keeps the place.
  const tick = () => {
    while (origin + stepTime(step) < ctx!.currentTime + AHEAD_SECONDS) {
      if (state.sounds.includes('lofi')) playStep(step, origin + stepTime(step))
      step++
    }
  }
  tick()
  timer = window.setInterval(tick, TICK_MS)
}

function start() {
  if (!ctx) {
    ctx = new AudioContext()
    master = new GainNode(ctx, { gain: 0 })
    master.connect(ctx.destination)
  }
  prepare()
  void ctx.resume()
  update({ playing: true })
}

export const music = {
  toggle() {
    if (!state.playing) return start()
    void ctx?.suspend()
    update({ playing: false })
  },
  /** The last one that goes off stops everything; the next start plays it again. */
  toggleSound(sound: Sound) {
    const on = !state.sounds.includes(sound)
    const sounds = SOUNDS.map(({ id }) => id).filter((id) =>
      id === sound ? on : state.sounds.includes(id),
    )
    if (sounds.length === 0) return music.toggle()
    localStorage.setItem(SOUNDS_KEY, sounds.join(' '))
    state = { ...state, sounds }
    if (ctx) prepare()
    update({})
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
