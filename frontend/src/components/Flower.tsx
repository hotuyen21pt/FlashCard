import { accent, COLORS } from '../lib/accent'
import { plantSize, type Plant } from '../lib/progress'

const PETALS = [0, 60, 120, 180, 240, 300]

/** A plant with its foot at 0,0, about 60 high in full bloom. Its colour is its deck's. */
export function Flower({ plant }: { plant: Plant }) {
  const size = plantSize(plant)
  const kind = plant.picture % 3
  return (
    <g className="flower" style={accent((COLORS[plant.color] ?? COLORS[0])[1])}>
      <g transform={`scale(${[0.75, 0.88, 1.05][size]})`}>
        <path
          fill="none"
          stroke="var(--own-tree)"
          strokeWidth="3.5"
          strokeLinecap="round"
          d={size === 0 ? 'M0 0v-24' : 'M0 0c-2-14 2-26 0-42'}
        />
        <path
          fill="var(--own-tree)"
          d="M0-8c-10 1-15-4-16-11 9-1 15 3 16 11zM0-14c10 1 15-4 16-11-9-1-15 3-16 11z"
        />
        {size === 0 && <ellipse cy="-28" rx="5" ry="8" fill="var(--petal)" />}
        {size > 0 && (
          <g className="flower-head" transform="translate(0 -46)">
            {kind === 0 &&
              PETALS.map((turn) => (
                <ellipse
                  key={turn}
                  cy="-9"
                  rx="6"
                  ry="9"
                  transform={`rotate(${turn})`}
                  fill="var(--petal)"
                />
              ))}
            {kind === 1 && (
              <path fill="var(--petal)" d="M-13-12-6-6 0-15 6-6l7-6c2 14-3 22-13 22s-15-8-13-22z" />
            )}
            {kind === 2 &&
              PETALS.map((turn) => (
                <circle
                  key={turn}
                  cy="-9"
                  r="6.5"
                  transform={`rotate(${turn})`}
                  fill="var(--petal)"
                />
              ))}
            {kind !== 1 && <circle r="5.5" fill="#ffd166" />}
          </g>
        )}
        {size === 2 && (
          <g transform="translate(13 -30) scale(.5)">
            <path d="M-26 40Q-6 20 0 0" fill="none" stroke="var(--own-tree)" strokeWidth="5" />
            {PETALS.map((turn) => (
              <circle key={turn} cy="-9" r="7" transform={`rotate(${turn})`} fill="var(--petal)" />
            ))}
            <circle r="6" fill="#ffd166" />
          </g>
        )}
      </g>
    </g>
  )
}
