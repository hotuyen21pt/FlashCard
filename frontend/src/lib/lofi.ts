// Endless lo-fi music made in the browser: electric piano, bass, soft drums and
// vinyl crackle. There is no recording, so there is nothing to license or download.

const STEP = 60 / 72 / 4 // One sixteenth note at 72 beats per minute.
const SWING = STEP * 0.28
const STEPS_PER_BAR = 16

// MIDI notes, one chord per bar: [bass, ...piano].
const CHORDS = [
  [38, 53, 57, 60, 64], // Dm9
  [43, 53, 57, 59, 64], // G13
  [36, 52, 55, 59, 62], // Cmaj9
  [45, 52, 55, 60, 62], // Am11
  [41, 52, 55, 57, 60], // Fmaj9
  [40, 50, 55, 59, 62], // Em7
  [38, 53, 57, 60, 64], // Dm9
  [43, 53, 57, 59, 62], // G9
]
const MELODY = [72, 74, 76, 79, 81] // C major pentatonic fits every chord.

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

function noiseBuffer(ctx: BaseAudioContext, seconds: number, sample: () => number) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = sample()
  return buffer
}

/** Builds the instruments on a context. Returns a function that plays one step. */
export function createBand(ctx: BaseAudioContext, output: AudioNode) {
  const warmth = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3200, Q: 0.3 })
  const glue = new DynamicsCompressorNode(ctx, { threshold: -20, ratio: 3, release: 0.3 })
  warmth.connect(glue).connect(output)

  const piano = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1300, Q: 0.4 })
  piano.connect(warmth)

  const melody = new GainNode(ctx, { gain: 0.5 })
  const echo = new DelayNode(ctx, { delayTime: STEP * 3 })
  const feedback = new GainNode(ctx, { gain: 0.35 })
  melody.connect(piano)
  melody.connect(echo).connect(feedback).connect(echo)
  feedback.connect(piano)

  // The slow pitch drift of an old tape.
  const drift = new OscillatorNode(ctx, { frequency: 0.45 })
  const driftDepth = new GainNode(ctx, { gain: 7 })
  drift.connect(driftDepth)
  drift.start()

  const hiss = noiseBuffer(ctx, 1, () => Math.random() * 2 - 1)
  const crackle = new AudioBufferSourceNode(ctx, {
    buffer: noiseBuffer(ctx, 5, () =>
      Math.random() < 0.00025 ? Math.random() * 1.2 - 0.6 : (Math.random() - 0.5) * 0.012,
    ),
    loop: true,
  })
  crackle.connect(new GainNode(ctx, { gain: 0.16 })).connect(warmth)
  crackle.start()

  function tone(
    out: AudioNode,
    midi: number,
    at: number,
    length: number,
    level: number,
    type: OscillatorType,
    drifts = true,
  ) {
    const osc = new OscillatorNode(ctx, { type, frequency: hertz(midi) })
    if (drifts) driftDepth.connect(osc.detune)
    const gain = new GainNode(ctx, { gain: 0 })
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(gain).connect(out)
    osc.start(at)
    osc.stop(at + length)
    osc.onended = () => gain.disconnect()
  }

  function key(out: AudioNode, midi: number, at: number, length: number, level: number) {
    tone(out, midi, at, length, level, 'triangle')
    tone(out, midi + 12, at, length * 0.4, level * 0.25, 'sine')
  }

  function brush(at: number, length: number, level: number, type: BiquadFilterType, freq: number) {
    const source = new AudioBufferSourceNode(ctx, { buffer: hiss })
    const filter = new BiquadFilterNode(ctx, { type, frequency: freq, Q: 0.7 })
    const gain = new GainNode(ctx, { gain: 0 })
    gain.gain.setValueAtTime(level, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    source.connect(filter).connect(gain).connect(warmth)
    source.start(at, Math.random() * 0.5, length)
    source.onended = () => gain.disconnect()
  }

  function kick(at: number) {
    const osc = new OscillatorNode(ctx, { frequency: 105 })
    const gain = new GainNode(ctx, { gain: 0 })
    osc.frequency.setValueAtTime(105, at)
    osc.frequency.exponentialRampToValueAtTime(44, at + 0.12)
    gain.gain.setValueAtTime(0.5, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
    osc.connect(gain).connect(warmth)
    osc.start(at)
    osc.stop(at + 0.3)
    osc.onended = () => gain.disconnect()
  }

  return function playStep(step: number, start: number) {
    const bar = Math.floor(step / STEPS_PER_BAR)
    const beat = step % STEPS_PER_BAR
    const at = start + (beat % 2 ? SWING : 0)
    const [bass, ...chord] = CHORDS[bar % CHORDS.length]

    if (beat === 0) {
      // Roll the chord slightly, the way a hand does.
      chord.forEach((note, i) => key(piano, note, at + i * 0.022, 3.1, 0.12))
      tone(warmth, bass, at, 1.5, 0.26, 'sine')
    }
    if (beat === 10) {
      chord.slice(1).forEach((note) => key(piano, note, at, 1.1, 0.055))
      tone(warmth, bass, at, 0.8, 0.18, 'sine')
    }
    if (beat % 2 === 0 && Math.random() < 0.24) {
      key(melody, MELODY[Math.floor(Math.random() * MELODY.length)], at, 1.3, 0.1)
    }

    // The drums join after two bars.
    if (bar < 2) return
    if (beat === 0 || beat === 7 || beat === 10) kick(at)
    if (beat === 4 || beat === 12) brush(at, 0.2, 0.2, 'bandpass', 1700)
    if (beat % 2 === 0) brush(at, 0.05, beat % 4 ? 0.07 : 0.045, 'highpass', 6500)
  }
}

export const stepTime = (step: number) => step * STEP
