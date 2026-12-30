import type { Rating } from '../lib/api'
import { accent } from '../lib/accent'
import { RATINGS } from '../lib/ratings'

/** How the session went: the share of answers the user knew, and the count of each rating. */
export function Result({ tally }: { tally: Partial<Record<Rating, number>> }) {
  const all = RATINGS.reduce((sum, { value }) => sum + (tally[value] ?? 0), 0)
  if (all === 0) return null
  const known = Math.round((100 * (all - (tally.again ?? 0))) / all)
  return (
    <>
      <div className="relative mx-auto my-6 grid size-40 place-items-center">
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
          <strong className="block font-display text-4xl">{known}%</strong>
          <span className="text-sm text-muted">nhớ được</span>
        </p>
      </div>
      <ul className="mb-6 grid grid-cols-4 gap-2">
        {RATINGS.map(({ value, label, color }) => (
          <li key={value} className="rounded-xl bg-accent-soft py-2" style={accent(color)}>
            <span className="block font-display text-2xl font-bold">{tally[value] ?? 0}</span>
            <span className="text-sm font-medium">{label}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
