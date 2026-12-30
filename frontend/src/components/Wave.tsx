import { useSpeaking } from '../lib/speech'
import { Icon } from './Icon'

const DELAYS = [0, 0.35, 0.15, 0.5, 0.25]

/** Bars that move with a sound. Quiet ones stay low. */
export function Wave({ quiet, big }: { quiet?: boolean; big?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center transition-transform duration-300 ${big ? 'h-9 gap-[3px]' : 'size-5 gap-[2px]'} ${quiet ? 'scale-y-25' : ''}`}
    >
      {(big ? [...DELAYS, ...DELAYS.slice(2)] : DELAYS).map((delay, i) => (
        <span
          key={i}
          className={`animate-bar h-full rounded-full bg-current ${big ? 'w-1' : 'w-0.5'}`}
          style={{ animationDelay: `-${delay + i * 0.07}s` }}
        />
      ))}
    </span>
  )
}

/** For the buttons that read a text aloud: a loudspeaker, or moving bars while it reads. */
export function SoundIcon() {
  return useSpeaking() ? <Wave /> : <Icon name="sound" />
}
