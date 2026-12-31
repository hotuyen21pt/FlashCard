import type { CSSProperties } from 'react'
import type { Mood } from '../lib/cat'
import type { Animal as Kind } from '../lib/pets'
import type { Wear } from '../lib/progress'

const DARK = '#3b2a20'
const BEAKS = ['penguin', 'chick']

/** Only the picture, in the same poses for every animal. PetCat moves it around. */
export function Animal({
  kind,
  mood,
  wears = [],
  className = '',
}: {
  kind: Kind
  mood: Mood
  wears?: readonly Wear[]
  className?: string
}) {
  const colours = {
    '--fur': kind.fur,
    '--body': kind.body ?? kind.fur ?? 'var(--fur)',
    '--belly': kind.belly,
    '--mark': kind.mark ?? 'var(--stripe)',
    '--edge': kind.edge,
  } as CSSProperties
  const Pose = mood === 'asleep' ? Asleep : mood === 'held' ? Held : Sitting
  return (
    <svg
      aria-hidden="true"
      data-mood={mood}
      data-animal={kind.id}
      viewBox="0 0 64 52"
      style={colours}
      className={`cat overflow-visible ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Pose kind={kind} mood={mood} wears={wears} />
    </svg>
  )
}

interface PoseProps {
  kind: Kind
  mood: Mood
  wears: readonly Wear[]
}

/** Hanging from the hand by its scruff, long and a bit surprised. */
function Held({ kind, wears }: PoseProps) {
  return (
    <g className="cat-held">
      {kind.tail === 'long' && (
        <path d="M40 66c10 4 12-8 6-14" fill="none" stroke="var(--body)" strokeWidth="6" />
      )}
      {kind.tail === 'bushy' && (
        <path fill="var(--body)" d="M38 62c10 8 20 2 16-12-8 0-14 4-16 12z" />
      )}
      <path
        fill="none"
        stroke="var(--body)"
        strokeWidth="7"
        d="M20 38l-5 12M44 38l5 12M24 68l-2 9M40 68l2 9"
      />
      <path
        fill="var(--body)"
        stroke="var(--edge, none)"
        d="M19 28h26c4 14 4 28 1 40-4 4-24 4-28 0-3-12-3-26 1-40z"
      />
      <path fill="var(--belly)" d="M26 34h12c2 11 2 21 0 30H26c-2-9-2-19 0-30z" />
      <Head kind={kind} mood="oops" wears={wears} />
    </g>
  )
}

function Sitting({ kind, mood, wears }: PoseProps) {
  return (
    <g>
      <Tail kind={kind} />
      <path fill="var(--body)" stroke="var(--edge, none)" d="M15 52c-1-17 5-26 17-26s18 9 17 26z" />
      <path fill="var(--belly)" d="M25 52c0-9 2-13 7-13s7 4 7 13z" />
      {BEAKS.includes(kind.id) && (
        <>
          <path fill="var(--belly)" d="M20 52c-1-10 3-16 12-16s13 6 12 16z" />
          <path fill="#ee9a3a" d="M20 52c0-4 9-4 9 0zM35 52c0-4 9-4 9 0z" />
          {/* Wings. */}
          <path
            fill="var(--mark)"
            d="M16 34c-6 4-8 9-7 13 4 0 8-3 9-7zM48 34c6 4 8 9 7 13-4 0-8-3-9-7z"
          />
        </>
      )}
      {wears.includes('bell') && (
        <>
          <path fill="#a8484a" d="M17.500 33c9 5 20 5 29 0l1 3c-9 6-22 6-31 0z" />
          <circle cx="32" cy="41" r="4" fill="#e5b84a" stroke="#a87a1e" />
          <path stroke="#7a5512" strokeWidth="1.400" d="M29.500 41.500h5M32 42v2" />
        </>
      )}
      {wears.includes('bow') && (
        <g fill="#3f6ea8" stroke="#2c4f7c">
          <path d="M32 39.500c-4-5-9-6-11-4-1 3-1 6 0 9 3 1 8-1 11-5zM32 39.500c4-5 9-6 11-4 1 3 1 6 0 9-3 1-8-1-11-5z" />
          <circle cx="32" cy="39.500" r="2.800" fill="#5b8bc6" />
        </g>
      )}
      {wears.includes('scarf') && (
        <g fill="#d5484f">
          <path d="M39 37l5 12 5-3-5-11z" />
          <path d="M17 33c9 6 21 6 30 0l1.500 5c-10 6-23 6-33 0z" />
        </g>
      )}
      <Head kind={kind} mood={mood} wears={wears} />
      {mood === 'happy' && (
        <path
          className="cat-heart"
          fill="#e5484d"
          d="M57 8c-3-4-8-1-6 3 1 2 4 4 6 5 2-1 5-3 6-5 2-4-3-7-6-3z"
        />
      )}
    </g>
  )
}

function Tail({ kind }: { kind: Kind }) {
  if (kind.tail === 'none') return null
  if (kind.tail === 'puff') {
    return <circle cx="49" cy="46" r="5.500" fill="var(--body)" stroke="var(--edge, none)" />
  }
  return (
    <g className="cat-tail">
      {kind.tail === 'long' ? (
        <path d="M46 47c12 1 14-9 9-17" fill="none" stroke="var(--body)" strokeWidth="6" />
      ) : (
        <>
          <path fill="var(--body)" d="M44 51c14 3 24-8 17-26-10 3-17 12-17 26z" />
          <path fill="var(--belly)" d="M61 25c3 7 3 12 1 16-3-1-7-3-9-7 2-4 5-7 8-9z" />
        </>
      )}
    </g>
  )
}

function Ears({ kind }: { kind: Kind }) {
  switch (kind.ears) {
    case 'long':
      return (
        <>
          <g fill="var(--fur)" stroke="var(--edge, none)">
            <ellipse cx="23" cy="0" rx="5.500" ry="14" transform="rotate(-8 23 0)" />
            <ellipse cx="41" cy="0" rx="5.500" ry="14" transform="rotate(8 41 0)" />
          </g>
          <g fill="var(--belly)">
            <ellipse cx="23" cy="0" rx="2.500" ry="9" transform="rotate(-8 23 0)" />
            <ellipse cx="41" cy="0" rx="2.500" ry="9" transform="rotate(8 41 0)" />
          </g>
        </>
      )
    case 'round':
      return (
        <g fill="var(--mark)">
          <circle cx="16.500" cy="9.500" r="6.500" />
          <circle cx="47.500" cy="9.500" r="6.500" />
        </g>
      )
    case 'small':
      return (
        <>
          <g fill="var(--fur)">
            <circle cx="18" cy="9" r="5" />
            <circle cx="46" cy="9" r="5" />
          </g>
          <g fill="var(--mark)">
            <circle cx="18" cy="9" r="2.500" />
            <circle cx="46" cy="9" r="2.500" />
          </g>
        </>
      )
    default:
      return null
  }
}

/** What is special about each face. It lies on the head and under the eyes. */
function Markings({ kind }: { kind: Kind }) {
  switch (kind.id) {
    case 'cat':
      return (
        <path
          stroke="var(--mark)"
          strokeWidth="2.500"
          d="M32 9.500v5M26.500 10.500l1 4M37.500 10.500l-1 4"
        />
      )
    case 'dog':
      return (
        <>
          <path
            fill="var(--mark)"
            d="M18 8c-8-1-11 8-10 18 1 5 7 4 8-1zM46 8c8-1 11 8 10 18-1 5-7 4-8-1z"
          />
          <ellipse cx="32" cy="28" rx="8.500" ry="6.500" fill="var(--belly)" />
        </>
      )
    case 'panda':
      return (
        <g fill="var(--mark)">
          <ellipse cx="23" cy="22" rx="5" ry="6" transform="rotate(25 23 22)" />
          <ellipse cx="41" cy="22" rx="5" ry="6" transform="rotate(-25 41 22)" />
        </g>
      )
    case 'fox':
      return (
        <path
          fill="var(--mark)"
          d="M13.200 23c7-1 15 0 18.800 6 3.800-6 11.800-7 18.800-6-1 8-9 13-18.800 13s-17.800-5-18.800-13z"
        />
      )
    case 'bear':
      return <ellipse cx="32" cy="28" rx="8.500" ry="6.500" fill="var(--belly)" />
    case 'penguin':
      return (
        <path
          fill="var(--belly)"
          d="M32 17c-3-5-14-5-14 5 0 8 6 12 14 12s14-4 14-12c0-10-11-10-14-5z"
        />
      )
    case 'hamster':
      return (
        <>
          <path
            fill="var(--belly)"
            d="M32 23c-6-2-15 0-17 5 3 5 9 8 17 8s14-3 17-8c-2-5-11-7-17-5z"
          />
          <g fill="var(--mark)" opacity=".7">
            <circle cx="19" cy="27.500" r="2.500" />
            <circle cx="45" cy="27.500" r="2.500" />
          </g>
        </>
      )
    case 'frog':
      return (
        <g fill="var(--fur)">
          <circle cx="21" cy="10" r="7.500" />
          <circle cx="43" cy="10" r="7.500" />
          <g fill="#fffdf2">
            <circle cx="21" cy="10" r="5.200" />
            <circle cx="43" cy="10" r="5.200" />
          </g>
        </g>
      )
    case 'chick':
      return (
        <path
          fill="none"
          stroke="var(--mark)"
          strokeWidth="2.500"
          d="M32 7c-1-3-3-4-5-4M32 7c0-3 2-5 4-5"
        />
      )
    default:
      return null
  }
}

function Head({ kind, mood, wears }: PoseProps) {
  const frog = kind.id === 'frog'
  const [left, right, y] = frog ? [21, 43, 10] : [23.5, 40.5, 21.5]
  const ink = kind.id === 'panda' ? '#ffffff' : DARK
  const wide = mood === 'oops' ? 3.2 : 2.3
  const curve = mood === 'happy' ? -3 : 3
  return (
    <g className="cat-head">
      <Ears kind={kind} />
      {kind.ears === 'pointed' ? (
        <>
          <path fill="var(--fur)" d="M13 21 14 3l11 7h14l11-7 1 18c0 9-8 15-19 15s-19-6-19-15z" />
          <path fill="var(--belly)" d="M17 8.500 17 15l5-4zM47 8.500 47 15l-5-4z" />
        </>
      ) : (
        <path
          fill="var(--fur)"
          stroke="var(--edge, none)"
          d="M13 21.500C13 12 21 7 32 7s19 5 19 14.500S43 36 32 36s-19-5-19-14.500z"
        />
      )}
      <Markings kind={kind} />
      {mood === 'happy' || mood === 'asleep' ? (
        <path
          fill="none"
          stroke={ink}
          strokeWidth="2.200"
          d={[left, right]
            .map((x) => `M${x - 3} ${y + 1}c1.500 ${curve} 4.500 ${curve} 6 0`)
            .join('')}
        />
      ) : (
        <g className="cat-eyes" fill={ink}>
          <ellipse cx={left} cy={y} rx={wide} ry="3" />
          <ellipse cx={right} cy={y} rx={wide} ry="3" />
        </g>
      )}
      {BEAKS.includes(kind.id) ? (
        <path fill="#ee9a3a" d={`M27 25h10l-5 ${mood === 'oops' ? 8 : 6}z`} />
      ) : (
        <>
          {!frog && (
            <path
              fill={kind.ears === 'pointed' ? '#e07a7a' : DARK}
              d="M29.500 25h5l-2.500 2.700z"
            />
          )}
          <Mouth wide={frog} open={mood === 'oops'} />
        </>
      )}
      {wears.includes('glasses') && mood !== 'asleep' && (
        <g fill="rgb(255 255 255 / 0.25)" stroke="#2c3e63" strokeWidth="1.800">
          <circle cx={left} cy={y} r="5.800" />
          <circle cx={right} cy={y} r="5.800" />
          <path fill="none" d={`M${left + 5.8} ${y}h${right - left - 11.6}`} />
        </g>
      )}
      {wears.includes('flower') && (
        // Beside the ear; the eyes of the frog are there.
        <g transform={frog ? 'translate(32 6)' : 'translate(45 9)'}>
          <g fill="#f3a9bd" stroke="#c96f8a" strokeWidth=".8">
            {[0, 72, 144, 216, 288].map((turn) => (
              <circle key={turn} cy="-3.600" r="2.900" transform={`rotate(${turn})`} />
            ))}
          </g>
          <circle r="2.200" fill="#f2c94c" />
        </g>
      )}
      <g transform={frog ? 'translate(0 -4)' : undefined}>
        {wears.includes('crown') ? (
          <>
            <path
              fill="#f5c542"
              stroke="#c9922a"
              d="M22 9 20-4l6.500 5L32-7l5.500 8L44-4 42 9q-10 3-20 0z"
            />
            <circle cx="32" cy="4" r="1.800" fill="#d5484f" />
          </>
        ) : (
          wears.includes('hat') && (
            <>
              <path fill="#4f7fc0" d="M20 8C20-6 44-6 44 8z" />
              <path
                fill="#f6f1e6"
                d="M18.500 6.500h27q2 0 2 2.200t-2 2.200h-27q-2 0-2-2.200t2-2.200z"
              />
              <circle cx="32" cy="-4" r="3.500" fill="#f6f1e6" />
            </>
          )
        )}
      </g>
    </g>
  )
}

function Mouth({ wide, open }: { wide: boolean; open: boolean }) {
  if (open) return <ellipse cx="32" cy={wide ? 27 : 31} rx={wide ? 3.5 : 1.8} ry="2" fill={DARK} />
  return (
    <path
      fill="none"
      stroke={DARK}
      strokeWidth="1.600"
      d={wide ? 'M21 24c4 6 18 6 22 0' : 'M32 28c0 3-5 3.500-5.500.8M32 28c0 3 5 3.500 5.500.8'}
    />
  )
}

function Asleep({ kind, mood, wears }: PoseProps) {
  return (
    <g>
      <g className="cat-breath">
        {kind.tail === 'puff' && (
          <circle cx="59" cy="44" r="5" fill="var(--body)" stroke="var(--edge, none)" />
        )}
        <path
          fill="var(--body)"
          stroke="var(--edge, none)"
          d="M4 52c-3-15 9-25 27-25s30 9 29 20c0 3-2 5-5 5z"
        />
        {kind.id === 'cat' && (
          <path stroke="var(--mark)" strokeWidth="2.500" d="M34 29v7M41 30.500l-1 7M48 34l-2 6" />
        )}
      </g>
      <g transform="translate(-6 25) scale(.74)">
        <Head kind={kind} mood={mood} wears={wears} />
      </g>
      {(kind.tail === 'long' || kind.tail === 'bushy') && (
        <path
          d="M58 49c-8 5-22 4-27 0"
          fill="none"
          stroke="var(--body)"
          strokeWidth={kind.tail === 'bushy' ? 9 : 6}
        />
      )}
      <g className="cat-z" fill="none" stroke="var(--color-ink)" strokeWidth="2">
        <path d="M36 17h6l-6 7h6" />
        <path d="M47 6h5l-5 6h5" />
      </g>
    </g>
  )
}
