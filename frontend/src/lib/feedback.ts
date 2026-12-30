// Short sounds and vibrations. The sounds are made here with Web Audio.
// iPhones have no vibration on the web, so they only get the sound.
import type { Rating } from './api'
import { readPref } from './prefs'

let ctx: AudioContext | null = null

/** Each note is [frequency in hertz, start in seconds]. */
function play(notes: [number, number][], length: number, level: number, vibration: number[]) {
  if (!readPref('effects', true)) return
  navigator.vibrate?.(vibration)
  ctx ??= new AudioContext()
  void ctx.resume()
  for (const [frequency, start] of notes) {
    const at = ctx.currentTime + start
    const osc = new OscillatorNode(ctx, { type: 'triangle', frequency })
    const gain = new GainNode(ctx, { gain: 0 })
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(ctx.destination)
    osc.start(at)
    osc.stop(at + length)
  }
}

const wrong = () =>
  play(
    [
      [233, 0],
      [196, 0.09],
    ],
    0.2,
    0.1,
    [30, 40, 30],
  )
const right = () =>
  play(
    [
      [523, 0],
      [659, 0.07],
      [784, 0.14],
    ],
    0.25,
    0.1,
    [15],
  )

export const feedback = {
  flip: () =>
    play(
      [
        [620, 0],
        [820, 0.03],
      ],
      0.07,
      0.05,
      [8],
    ),
  answer: (correct: boolean) => (correct ? right() : wrong()),
  rate(rating: Rating) {
    if (rating === 'again') wrong()
    else if (rating === 'hard') play([[440, 0]], 0.18, 0.09, [12])
    else right()
  },
  done: () =>
    play(
      [
        [523, 0],
        [659, 0.1],
        [784, 0.2],
        [1047, 0.32],
      ],
      0.45,
      0.11,
      [20, 40, 20, 40, 60],
    ),
}
