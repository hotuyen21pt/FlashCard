import type { CSSProperties } from 'react'
import { Confetti } from './Confetti'
import { Icon } from './Icon'

/** 0 for no milestone; otherwise how big the celebration is, 1 to 3. */
export function comboLevel(combo: number) {
  if (combo === 3) return 1
  if (combo === 5) return 2
  return combo >= 10 && combo % 5 === 0 ? 3 : 0
}

const SPARKS = [0, 8, 14, 22]
const COLORS = ['#e5484d', '#f2b01e', '#3b82d6', '#2f9e6e', '#8b6be0']

/** The number of right answers in a row, from two on. */
export function ComboCount({ combo }: { combo: number }) {
  if (combo < 2) return null
  return (
    <span
      key={combo}
      className="animate-pop inline-flex items-center gap-0.5 rounded-full bg-paper px-2 text-sm font-semibold text-ink"
    >
      <span className="text-[#c2410c] dark:text-[#ffb15c]" aria-hidden="true">
        <Icon name="flame" />
      </span>
      {combo}
      <span className="sr-only"> thẻ đúng liên tiếp</span>
    </span>
  )
}

/** Shows for a moment at 3, 5, 10, 15… right answers in a row. It never blocks a tap. */
export function ComboBurst({ combo }: { combo: number }) {
  const level = comboLevel(combo)
  return (
    <div
      role="status"
      className="pointer-events-none absolute inset-x-0 top-full z-20 grid place-items-center"
    >
      {level > 0 && (
        <div key={combo} className="combo mt-12" data-level={level}>
          {Array.from({ length: SPARKS[level] }, (_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="spark"
              style={
                {
                  '--angle': `${(360 / SPARKS[level]) * i}deg`,
                  '--far': `${70 + level * 22 + (i % 3) * 16}px`,
                  background: COLORS[i % COLORS.length],
                } as CSSProperties
              }
            />
          ))}
          <p className="combo-text">
            <Icon name="flame" />
            {combo} liên tiếp!
          </p>
          {level === 3 && <Confetti />}
        </div>
      )}
    </div>
  )
}
