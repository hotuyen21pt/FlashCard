// Rain, a café and a campfire, made from noise in the browser. As with the music,
// there is no recording, so there is nothing to license or download.

export const SCENES = [
  { id: 'rain', name: 'Mưa rơi' },
  { id: 'cafe', name: 'Quán cà phê' },
  { id: 'fire', name: 'Lửa trại' },
] as const
export type Scene = (typeof SCENES)[number]['id']

const LOOP_SECONDS = 9
const FADE_SECONDS = 0.5

/** A sound that repeats. Its end flows into its start, so the seam is not heard. */
function loop(ctx: BaseAudioContext, fill: (data: Float32Array, rate: number) => void) {
  const rate = ctx.sampleRate
  const fade = Math.floor(FADE_SECONDS * rate)
  const raw = new Float32Array(LOOP_SECONDS * rate + fade)
  fill(raw, rate)
  const length = raw.length - fade
  const buffer = ctx.createBuffer(1, length, rate)
  const data = buffer.getChannelData(0)
  data.set(raw.subarray(0, length))
  for (let i = 0; i < fade; i++) {
    const share = i / fade
    data[i] = raw[i] * Math.sqrt(share) + raw[length + i] * Math.sqrt(1 - share)
  }
  const source = new AudioBufferSourceNode(ctx, { buffer, loop: true })
  source.start()
  return source
}

const noise = () => Math.random() * 2 - 1

/** Deep noise, like wind far away. */
function rumble(data: Float32Array) {
  let level = 0
  for (let i = 0; i < data.length; i++) {
    level = (level + 0.02 * noise()) / 1.02
    data[i] = level * 3.5
  }
}

/** Short sounds at random moments, on top of what is there. */
function scatter(
  data: Float32Array,
  rate: number,
  perSecond: number,
  sound: (seconds: number, pitch: number) => number,
  length: number,
  level: number,
) {
  const samples = Math.floor(length * rate)
  for (let n = 0; n < (data.length / rate) * perSecond; n++) {
    const at = Math.floor(Math.random() * (data.length - samples))
    const pitch = Math.random()
    const loud = level * (0.25 + 0.75 * Math.random() ** 2)
    for (let i = 0; i < samples; i++) data[at + i] += loud * sound(i / rate, pitch)
  }
}

const MAKERS: Record<Scene, (ctx: BaseAudioContext, out: AudioNode) => void> = {
  rain(ctx, out) {
    const high = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 450 })
    const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 6500 })
    const drops = (t: number, pitch: number) =>
      Math.sin(2 * Math.PI * (900 + 2200 * pitch) * t) * Math.exp(-t * 170)
    loop(ctx, (data, rate) => {
      for (let i = 0; i < data.length; i++) data[i] = noise() * 0.13
      scatter(data, rate, 38, drops, 0.03, 0.3)
    })
      .connect(high)
      .connect(low)
      .connect(out)
  },
  cafe(ctx, out) {
    // Many voices far away: noise in the range of speech that swells like syllables.
    for (const [frequency, speed] of [
      [280, 3.1],
      [520, 4.3],
      [900, 5.2],
      [1500, 3.7],
    ]) {
      const voice = new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q: 2.2 })
      loop(ctx, (data, rate) => {
        let loud = 0
        let aim = 0
        const step = Math.floor(rate / speed)
        for (let i = 0; i < data.length; i++) {
          if (i % step === 0) aim = Math.random() ** 1.5
          loud += (aim - loud) / (rate * 0.06)
          data[i] = noise() * (0.12 + 0.55 * loud)
        }
      })
        .connect(voice)
        .connect(out)
    }
    const clink = (t: number, pitch: number) =>
      (Math.sin(2 * Math.PI * (2300 + 1300 * pitch) * t) +
        0.5 * Math.sin(2 * Math.PI * (3900 + 2100 * pitch) * t)) *
      Math.exp(-t * 26)
    loop(ctx, (data, rate) => scatter(data, rate, 0.7, clink, 0.2, 0.05)).connect(out)
  },
  fire(ctx, out) {
    const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420 })
    loop(ctx, rumble).connect(low).connect(out)
    const high = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 900 })
    loop(ctx, (data, rate) => {
      scatter(data, rate, 11, (t) => noise() * Math.exp(-t * 700), 0.012, 0.6)
      scatter(data, rate, 1.2, (t) => noise() * Math.exp(-t * 130), 0.05, 0.5)
    })
      .connect(high)
      .connect(out)
  },
}

export const createScene = (scene: Scene, ctx: BaseAudioContext, out: AudioNode) =>
  MAKERS[scene](ctx, out)
