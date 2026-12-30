import { useState, type CSSProperties } from 'react'
import { season, useLook, type Season } from '../lib/look'

const between = (min: number, max: number) => min + Math.random() * (max - min)

const SHAPES: Record<Season, string[]> = {
  spring: ['M10 1c6 4 7 12 0 18C3 13 4 5 10 1z', 'M10 3c5 2 8 8 2 14C5 15 3 8 10 3z'],
  summer: ['M10 4a6 6 0 100 12 6 6 0 000-12z'],
  autumn: ['M10 0c7 5 8 12 1 17l-1 3-1-3C2 12 3 5 10 0z', 'M2 10C6 2 14 2 19 9c-5 7-13 8-17 1z'],
  winter: ['M10 3a7 7 0 100 14 7 7 0 000-14z'],
}
const PIECES = 12

/** A few petals, leaves or snowflakes that fall slowly. In summer, fireflies at night. */
export function Weather() {
  const { weather, skin } = useLook()
  if (!weather) return null
  const now = skin === 'sakura' ? 'spring' : season()
  return <Falling key={now} now={now} />
}

function Falling({ now }: { now: Season }) {
  const [pieces] = useState(() =>
    Array.from({ length: PIECES }, (_, i) => {
      const time = between(14, 26)
      return {
        left: `${(100 / PIECES) * i + between(0, 6)}%`,
        '--size': `${between(9, 18)}px`,
        '--sway': `${between(20, 70)}px`,
        '--height': `${between(20, 85)}vh`,
        '--time': `${time}s`,
        // Negative, so that the first ones are already on their way.
        '--wait': `-${between(0, time)}s`,
      } as CSSProperties
    }),
  )
  return (
    <div aria-hidden="true" data-season={now} className="weather">
      {pieces.map((style, i) => (
        <svg key={i} viewBox="0 0 20 20" style={style}>
          <path d={SHAPES[now][i % SHAPES[now].length]} />
        </svg>
      ))}
    </div>
  )
}
