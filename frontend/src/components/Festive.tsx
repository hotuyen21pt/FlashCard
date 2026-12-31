import { festival, useLook } from '../lib/look'
import { localToday } from '../lib/format'

const BULBS = ['#ffe3a3', '#f7cf7c']
const PIECES = 13

/** What hangs under the top of the bookcase before Christmas and around Tết. */
export function Festive() {
  const { weather } = useLook()
  const now = festival(localToday())
  if (!weather || !now) return null
  return (
    <div aria-hidden="true" data-festival={now} className="festive">
      <svg viewBox="0 0 130 12" preserveAspectRatio="none" className="festive-string">
        <path d={'M0 1' + 'q5 8 10 0'.repeat(PIECES)} />
      </svg>
      {Array.from({ length: PIECES }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 20 24"
          className="festive-piece"
          style={{ left: `${((i + 0.5) / PIECES) * 100}%`, animationDelay: `-${(i % 4) * 0.7}s` }}
        >
          {now === 'christmas' ? (
            <>
              <path fill="#5b6b62" d="M7 0h6v6H7z" />
              <path fill={BULBS[i % BULBS.length]} d="M10 5c7 3 6 13 0 18C4 18 3 8 10 5z" />
            </>
          ) : i % 3 === 1 ? (
            <>
              <path fill="#b04a45" d="M4 3h12v19H4z" />
              <path fill="#8e3733" d="M4 3h12l-6 7z" />
              <circle cx="10" cy="12" r="2.500" fill="#f7c948" />
            </>
          ) : (
            <>
              {[0, 72, 144, 216, 288].map((turn) => (
                <ellipse
                  key={turn}
                  cx="10"
                  cy="7"
                  rx="3.600"
                  ry="4.600"
                  fill={i % 2 ? '#e2b0b8' : '#e3c26a'}
                  transform={`rotate(${turn} 10 12)`}
                />
              ))}
              <circle cx="10" cy="12" r="2.200" fill="#c8602f" />
            </>
          )}
        </svg>
      ))}
    </div>
  )
}
