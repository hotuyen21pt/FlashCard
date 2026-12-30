import { GrowingTree } from './GrowingTree'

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

/**
 * The picture behind a page: hills, trees and a small house. The colours come
 * from the --sky-* and --hill-* variables, so it follows the day and night theme.
 * On the study screen (plain) it is only quiet shapes in the deck's colour.
 */
export function Scenery({ plain }: { plain?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMax slice"
      className={`scenery ${plain ? 'scenery-plain' : ''}`}
    >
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
            <circle cx="1130" cy="190" r="110" fill="#ffd98a" opacity=".35" />
            <circle cx="1130" cy="190" r="66" fill="#ffcf6b" />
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
        <g transform="translate(700 672)">
          <path fill="var(--house)" d="M8 40h84v62H8z" />
          <path fill="var(--roof)" d="M-4 44 50 0l54 44z" />
          <path fill="var(--roof)" d="M72 4h12v24H72z" />
          <path fill="var(--window)" d="M22 56h22v20H22zM58 56h20v46H58z" />
        </g>
      )}
      {TREES.map(([x, y, size]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
          <path fill="var(--trunk)" d="M-4 0h8v34h-8z" />
          <path
            fill="var(--tree)"
            d="M0-86c26 28 34 52 34 66 0 18-14 28-34 28s-34-10-34-28c0-14 8-38 34-66z"
          />
        </g>
      ))}
      {!plain && (
        <g transform="translate(872 738)">
          <GrowingTree />
        </g>
      )}
      <path fill="var(--hill-near)" d="M0 830c220-60 420-50 640-14s480 30 800-36v120H0z" />
    </svg>
  )
}
