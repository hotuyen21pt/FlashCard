import { useState } from 'react'
import type { Rating } from '../lib/api'
import { accent } from '../lib/accent'
import { useProgress } from '../lib/progress'
import { RATINGS } from '../lib/ratings'

const MAX_WORDS = 3

function lasted(ms: number) {
  const minutes = Math.round(ms / 60_000)
  return minutes < 1 ? 'chưa đến 1 phút' : `${minutes} phút`
}

/** How the session went, in numbers and as a few lines that write themselves. */
export function Result({
  tally,
  hard,
  startedAt,
}: {
  tally: Partial<Record<Rating, number>>
  hard: string[]
  startedAt: number
}) {
  const { today, yesterday, goal } = useProgress()
  const [endedAt] = useState(Date.now)
  const all = RATINGS.reduce((sum, { value }) => sum + (tally[value] ?? 0), 0)
  if (all === 0) return null
  const known = Math.round((100 * (all - (tally.again ?? 0))) / all)
  const more = today - yesterday
  const lines = [
    `Buổi này: ${all} thẻ, ${lasted(endedAt - startedAt)}.`,
    yesterday > 0 && more > 0
      ? `Hôm nay ${today} thẻ, hơn hôm qua ${more} thẻ.`
      : `Hôm nay được ${today} thẻ.`,
    today >= goal ? `Đã đạt mục tiêu ${goal} thẻ.` : `Còn ${goal - today} thẻ nữa là đủ mục tiêu.`,
    hard.length > 0 &&
      `Nên xem lại: ${hard.slice(0, MAX_WORDS).join(', ')}${hard.length > MAX_WORDS ? '…' : ''}`,
  ].filter((line) => line !== false)
  return (
    <>
      <div className="relative mx-auto my-3 grid size-28 sm:size-40 place-items-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="absolute inset-0 -rotate-90"
          fill="none"
          strokeWidth="9"
          style={accent('#2b7a58')}
        >
          <circle cx="50" cy="50" r="44" className="stroke-accent-soft" />
          {known > 0 && (
            <circle
              cx="50"
              cy="50"
              r="44"
              pathLength="100"
              strokeDasharray={`${known} 100`}
              strokeLinecap="round"
              className="animate-ring stroke-accent-line"
            />
          )}
        </svg>
        <p>
          <strong className="block font-display text-3xl sm:text-4xl">{known}%</strong>
          <span className="text-sm text-muted">nhớ được</span>
        </p>
      </div>
      <ul className="grid grid-cols-4 gap-2">
        {RATINGS.map(({ value, label, color }) => (
          <li key={value} className="rounded-xl bg-accent-soft py-2" style={accent(color)}>
            <span className="block font-display text-2xl font-bold">{tally[value] ?? 0}</span>
            <span className="text-sm font-medium">{label}</span>
          </li>
        ))}
      </ul>
      <ul className="summary">
        {lines.map((line, i) => (
          <li key={i} style={{ animationDelay: `${0.5 + i * 0.55}s` }}>
            {line}
          </li>
        ))}
      </ul>
    </>
  )
}
