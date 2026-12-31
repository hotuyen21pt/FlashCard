import type { Mood } from '../lib/cat'

/** Only the picture. PetCat moves it around. */
export function Cat({ mood }: { mood: Mood }) {
  return (
    <svg
      aria-hidden="true"
      data-mood={mood}
      viewBox="0 0 64 52"
      className="cat h-11 w-14 overflow-visible"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {mood === 'asleep' ? <Asleep /> : mood === 'held' ? <Held /> : <Sitting mood={mood} />}
    </svg>
  )
}

/** Hanging from the hand by its scruff, long and a bit surprised. */
function Held() {
  return (
    <g className="cat-held">
      <path d="M40 66c10 4 12-8 6-14" fill="none" stroke="var(--fur)" strokeWidth="6" />
      <path fill="var(--fur)" d="M19 28h26c4 14 4 28 1 40-4 4-24 4-28 0-3-12-3-26 1-40z" />
      <path fill="var(--belly)" d="M26 34h12c2 11 2 21 0 30H26c-2-9-2-19 0-30z" />
      <path
        fill="none"
        stroke="var(--fur)"
        strokeWidth="7"
        d="M20 38l-5 12M44 38l5 12M24 68l-2 9M40 68l2 9"
      />
      <Head mood="oops" />
    </g>
  )
}

function Sitting({ mood }: { mood: Mood }) {
  return (
    <g>
      <path
        className="cat-tail"
        d="M46 47c12 1 14-9 9-17"
        fill="none"
        stroke="var(--fur)"
        strokeWidth="6"
      />
      <path fill="var(--fur)" d="M15 52c-1-17 5-26 17-26s18 9 17 26z" />
      <path fill="var(--belly)" d="M25 52c0-9 2-13 7-13s7 4 7 13z" />
      <Head mood={mood} />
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

function Head({ mood }: { mood: Mood }) {
  return (
    <g className="cat-head">
      <path fill="var(--fur)" d="M13 21 14 3l11 7h14l11-7 1 18c0 9-8 15-19 15s-19-6-19-15z" />
      <path fill="var(--belly)" d="M17 8.5 17 15l5-4zM47 8.5 47 15l-5-4z" />
      <path
        stroke="var(--stripe)"
        strokeWidth="2.5"
        d="M32 9.500v5M26.5 10.500l1 4M37.5 10.500l-1 4"
      />
      {mood === 'happy' ? (
        <path
          fill="none"
          stroke="#3b2a20"
          strokeWidth="2.2"
          d="M20.5 22.500c1.5-3 4.5-3 6 0M37.5 22.500c1.5-3 4.5-3 6 0"
        />
      ) : (
        <g className="cat-eyes" fill="#3b2a20">
          <ellipse cx="23.5" cy="21.5" rx={mood === 'oops' ? 3.2 : 2.3} ry="3" />
          <ellipse cx="40.5" cy="21.5" rx={mood === 'oops' ? 3.2 : 2.3} ry="3" />
        </g>
      )}
      <path fill="#e07a7a" d="M30 25.500h4l-2 2.200z" />
      {mood === 'oops' ? (
        <ellipse cx="32" cy="31" rx="1.8" ry="2" fill="#3b2a20" />
      ) : (
        <path
          fill="none"
          stroke="#3b2a20"
          strokeWidth="1.6"
          d="M32 28c0 3-5 3.5-5.5.8M32 28c0 3 5 3.5 5.5.8"
        />
      )}
    </g>
  )
}

function Asleep() {
  return (
    <g>
      <g className="cat-breath">
        <path fill="var(--fur)" d="M4 52c-3-15 9-25 27-25s30 9 29 20c0 3-2 5-5 5z" />
        <path stroke="var(--stripe)" strokeWidth="2.5" d="M34 29v7M41 30.500l-1 7M48 34l-2 6" />
      </g>
      <path fill="var(--fur)" d="M4 40 5 27l8 5h9l8-5 1 13c0 7-6 12-13.5 12S4 47 4 40z" />
      <path fill="var(--belly)" d="M7.5 31v4l3.5-2.500zM27.5 31v4L24 32.500z" />
      <path
        fill="none"
        stroke="#3b2a20"
        strokeWidth="1.8"
        d="M9 41c1 2 4 2 5 0M21 41c1 2 4 2 5 0M17.5 45.500v0"
      />
      <path d="M58 49c-8 5-22 4-27 0" fill="none" stroke="var(--fur)" strokeWidth="6" />
      <g className="cat-z" fill="none" stroke="var(--color-ink)" strokeWidth="2">
        <path d="M36 17h6l-6 7h6" />
        <path d="M47 6h5l-5 6h5" />
      </g>
    </g>
  )
}
