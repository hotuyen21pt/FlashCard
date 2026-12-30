import { useState } from 'react'
import { partOfDay, type PartOfDay } from '../lib/look'
import { useProgress } from '../lib/progress'
import { Flower } from './Flower'
import { GrowingTree } from './GrowingTree'
import { Weather } from './Weather'

const STARS = [
  [90, 80],
  [210, 150],
  [330, 60],
  [470, 130],
  [590, 50],
  [700, 170],
  [820, 90],
  [930, 150],
  [1040, 60],
  [1290, 190],
  [1380, 70],
  [150, 250],
  [640, 260],
  [1010, 250],
]
const TREES = [
  [120, 742, 1],
  [170, 752, 0.75],
  [420, 772, 0.9],
  [980, 752, 0.8],
  [1240, 720, 1.1],
  [1300, 726, 0.8],
]
/** Low in the morning and the evening. The near ones are inside the part that phones show. */
const SUN: Record<PartOfDay, [x: number, y: number]> = {
  dawn: [590, 570],
  day: [1130, 190],
  dusk: [620, 590],
  night: [620, 590],
}
/** Where the plants of finished decks stand, on the hill of the user's tree. */
const PLANTS = [
  [640, 750],
  [590, 742],
  [930, 748],
  [545, 735],
  [825, 752],
  [500, 728],
  [1060, 728],
  [450, 728],
  [1110, 724],
]

/**
 * The picture behind a page: hills, trees and a small house. The colours come
 * from the --sky-* and --hill-* variables, so it follows the chosen look and the theme.
 * The sky also follows the clock, and what falls from it follows the season.
 * On the study screen (plain) it is only quiet shapes in the deck's colour.
 */
export function Scenery({ plain }: { plain?: boolean }) {
  const [time] = useState(partOfDay)
  const [sunX, sunY] = SUN[time]
  return (
    <>
      <svg
        aria-hidden="true"
        data-time={time}
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMax slice"
        className={`scenery ${plain ? 'scenery-plain' : ''}`}
      >
        {!plain && (
          <>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0.15" stopColor="var(--sky-low)" stopOpacity="0" />
              <stop offset="1" stopColor="var(--sky-low)" />
            </linearGradient>
            <path fill="url(#sky)" d="M0 0h1440v700H0z" />
          </>
        )}
        <g className="hidden dark:block" fill="#fff">
          {STARS.map(([x, y], i) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r={i % 3 ? 1.8 : 2.8}
              className="animate-twinkle"
              style={{ animationDelay: `-${(i * 0.7) % 4}s` }}
            />
          ))}
        </g>
        {!plain && (
          <>
            <g className="dark:hidden">
              <circle cx={sunX} cy={sunY} r="110" fill="var(--sun)" opacity=".3" />
              <circle cx={sunX} cy={sunY} r="66" fill="var(--sun)" />
            </g>
            <path
              className="hidden dark:block"
              fill="#f6e7b4"
              d="M1150 118a78 78 0 1 0 62 118 64 64 0 1 1-62-118z"
            />
            <g className="animate-drift" fill="var(--cloud)">
              <path d="M180 300a34 34 0 0 1 6-67 52 52 0 0 1 98-14 40 40 0 0 1 54 37 23 23 0 0 1-4 44z" />
              <path d="M820 230a26 26 0 0 1 4-51 40 40 0 0 1 75-11 31 31 0 0 1 42 28 18 18 0 0 1-3 34z" />
            </g>
          </>
        )}
        <path
          fill="var(--hill-far)"
          d="M0 640c160-90 300-110 470-40s300 40 460-30 330-90 510 20v310H0z"
        />
        <path
          fill="var(--hill-mid)"
          d="M0 740c200-80 380-60 560-10s380 40 520-20 250-60 360-20v210H0z"
        />
        {!plain && (
          <g className="boat" transform="translate(676 640) scale(.85)">
            <path fill="var(--house)" d="M52 0v62H6zM60 12l34 50H60z" />
            <path fill="var(--roof)" d="M-6 68h118l-18 28H12z" />
          </g>
        )}
        {!plain && (
          <g className="land" transform="translate(700 672)">
            <path fill="var(--house)" d="M8 40h84v62H8z" />
            <path fill="var(--roof)" d="M-4 44 50 0l54 44z" />
            <path fill="var(--roof)" d="M72 4h12v24H72z" />
            <path fill="var(--window)" d="M22 56h22v20H22zM58 56h20v46H58z" />
          </g>
        )}
        {TREES.map(([x, y, size]) => (
          <g key={x} className="land" transform={`translate(${x} ${y}) scale(${size})`}>
            <path fill="var(--trunk)" d="M-4 0h8v34h-8z" />
            <path
              fill="var(--tree)"
              d="M0-86c26 28 34 52 34 66 0 18-14 28-34 28s-34-10-34-28c0-14 8-38 34-66z"
            />
          </g>
        ))}
        {!plain && (
          <>
            <path
              className="island"
              fill="var(--sand)"
              d="M400 790c60-60 160-64 260-46 90-14 380-24 520 46z"
            />
            <g transform="translate(872 738)">
              <GrowingTree />
            </g>
            <Plants />
          </>
        )}
        <path fill="var(--hill-near)" d="M0 830c220-60 420-50 640-14s480 30 800-36v120H0z" />
      </svg>
      {!plain && <Weather />}
    </>
  )
}

function Plants() {
  const { plants } = useProgress()
  return PLANTS.map(([x, y], i) => {
    const plant = plants[plants.length - 1 - i]
    return (
      plant && (
        <g key={x} transform={`translate(${x} ${y})`}>
          <Flower plant={plant} />
        </g>
      )
    )
  })
}
