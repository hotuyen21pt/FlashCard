import { useState, type CSSProperties } from 'react'

const COLORS = ['#e5484d', '#3b82d6', '#2f9e6e', '#8b6be0', '#f2b01e', '#17a2b8']

const between = (min: number, max: number) => min + Math.random() * (max - min)

/** Little paper cards that fall once. */
export function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 44 }, (_, i) => ({
      left: `${between(0, 100)}%`,
      background: COLORS[i % COLORS.length],
      '--drift': `${between(-90, 90)}px`,
      '--spin': `${between(-720, 720)}deg`,
      '--time': `${between(1.8, 3.4)}s`,
      '--wait': `${between(0, 0.5)}s`,
    })),
  )
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden motion-reduce:hidden"
    >
      {pieces.map((style, i) => (
        <span
          key={i}
          className="animate-confetti absolute top-0 h-2.5 w-4 rounded-[2px]"
          style={style as CSSProperties}
        />
      ))}
    </div>
  )
}
