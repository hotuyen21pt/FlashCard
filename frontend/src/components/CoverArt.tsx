import type { ReactNode } from 'react'

const Leaf = ({ at, fill }: { at: string; fill: string }) => (
  <g transform={at}>
    <path fill={fill} d="M0 0c-34-26-38-70 0-112C38-70 34-26 0 0z" />
    <path d="M0 0v-92M0-24l-15-14M0-24l15-14M0-50l-14-13M0-50l14-13" stroke="var(--shine)" />
  </g>
)

const Star = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <path
    fill="var(--art-light)"
    transform={`translate(${x} ${y}) scale(${r})`}
    d="M0-1C.12-.25.25-.12 1 0 .25.12.12.25 0 1-.12.25-.25.12-1 0-.25-.12-.12-.25 0-1z"
  />
)

/** Drawn towards the bottom right, because the name of the deck is at the top left. */
const SCENES: ReactNode[] = [
  // Mountains and sun
  <>
    <circle cx="318" cy="72" r="58" fill="var(--shine)" />
    <circle cx="318" cy="72" r="36" fill="var(--art-light)" />
    <path fill="var(--art-1)" d="M120 220 232 92l44 52 38-40 116 116z" />
    <path fill="var(--art-light)" d="m232 92-26 30 14 8 12-10 14 12 12-10z" />
    <path fill="var(--art-2)" d="M0 220c70-44 130-44 200-16s130 6 200-28v44z" />
  </>,
  // Waves
  <>
    <circle cx="330" cy="54" r="30" fill="var(--art-light)" />
    <path fill="var(--shine)" d="M0 132c50-30 84-30 134 0s84 30 134 0 84-30 132 0v88H0z" />
    <path fill="var(--art-1)" d="M0 162c44-26 90-26 134 0s90 26 134 0 90-26 132 0v58H0z" />
    <path fill="var(--art-2)" d="M0 194c50-22 84-22 134 0s84 22 134 0 84-22 132 0v26H0z" />
  </>,
  // Leaves
  <>
    <circle cx="336" cy="150" r="104" fill="var(--shine)" />
    <Leaf at="translate(346 226) rotate(-52) scale(1.2)" fill="var(--art-1)" />
    <Leaf at="translate(350 226) rotate(-18) scale(1.45)" fill="var(--art-2)" />
    <Leaf at="translate(356 226) rotate(18) scale(1.25)" fill="var(--art-1)" />
    <Leaf at="translate(60 238) rotate(24) scale(.7)" fill="var(--shine)" />
  </>,
  // Rainbow and clouds
  <>
    <g fill="none" strokeWidth="20">
      <circle cx="330" cy="214" r="136" stroke="var(--art-1)" />
      <circle cx="330" cy="214" r="116" stroke="var(--art-light)" />
      <circle cx="330" cy="214" r="96" stroke="var(--art-2)" />
      <circle cx="330" cy="214" r="76" stroke="var(--shine)" />
    </g>
    <path
      fill="var(--art-light)"
      d="M150 220a24 24 0 0112-44 36 36 0 0168-8 28 28 0 0140 26 24 24 0 010 26z"
    />
  </>,
  // Bubbles
  <>
    <circle cx="350" cy="168" r="78" fill="var(--art-1)" />
    <circle cx="262" cy="196" r="46" fill="var(--art-2)" />
    <circle cx="300" cy="70" r="30" fill="var(--shine)" />
    <circle cx="376" cy="50" r="42" fill="var(--art-2)" />
    <circle cx="196" cy="150" r="16" fill="var(--art-light)" />
    <circle cx="70" cy="210" r="34" fill="var(--shine)" />
    <g fill="none" stroke="var(--art-light)" strokeWidth="5" strokeLinecap="round">
      <path d="M300 150a54 54 0 0128-34M232 184a32 32 0 0116-18M348 40a30 30 0 0114-14" />
    </g>
  </>,
  // Planet and stars
  <>
    <circle cx="318" cy="142" r="62" fill="var(--art-1)" />
    <path fill="var(--art-2)" d="M264 112a62 62 0 01110 2c-30 18-76 18-110-2z" />
    <ellipse
      cx="318"
      cy="146"
      rx="104"
      ry="24"
      transform="rotate(-18 318 146)"
      fill="none"
      stroke="var(--art-light)"
      strokeWidth="9"
      strokeDasharray="236 118"
      strokeDashoffset="-4"
    />
    <Star x={226} y={64} r={15} />
    <Star x={372} y={40} r={20} />
    <Star x={176} y={176} r={11} />
    <Star x={60} y={196} r={14} />
  </>,
]

/** The picture on the cover of a deck. Like the colour, it comes from the id. */
export function CoverArt({ deckId }: { deckId: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 220"
      preserveAspectRatio="xMaxYMax slice"
      strokeWidth="2.5"
      strokeLinecap="round"
      fill="none"
      className="cover-art"
    >
      {SCENES[parseInt(deckId.slice(-6), 16) % SCENES.length]}
    </svg>
  )
}
