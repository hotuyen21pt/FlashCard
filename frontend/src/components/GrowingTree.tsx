import { Link } from 'react-router'
import { useProgress } from '../lib/progress'
import { Icon } from './Icon'

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/** First day of each stage, and how tall the tree gets while in it. */
const STAGES = [0, 1, 3, 7, 14, 30]

/** The user's own tree. It stands on the middle hill, with its foot at 0,0. */
export function GrowingTree() {
  const { days, resting } = useProgress().tree
  const stage = STAGES.findLastIndex((from) => days >= from)
  const next = STAGES[stage + 1]
  const progress = next ? (days - STAGES[stage]) / (next - STAGES[stage]) : 1
  return (
    <g data-stage={stage} className="own-tree" opacity={resting ? 0.6 : 1}>
      <ellipse cx="0" cy="3" rx={16 + stage * 6} ry="7" fill="var(--soil)" />
      <g transform={`scale(${1 + progress * 0.3})`}>
        {stage === 0 && <ellipse cx="0" cy="-2" rx="4" ry="6" fill="var(--trunk)" />}
        {stage === 1 && (
          <g>
            <path d="M0 0v-30" stroke="var(--own-tree)" strokeWidth="4" strokeLinecap="round" />
            <path
              fill="var(--own-tree)"
              d="M0-20c-20 2-26-10-27-20 16-1 26 6 27 20zM0-28c18 0 24-10 25-19-15-1-24 6-25 19z"
            />
          </g>
        )}
        {stage === 2 && (
          <g>
            <path d="M-4 0 -2-46h4L4 0z" fill="var(--trunk)" />
            <circle cx="0" cy="-60" r="25" fill="var(--own-tree)" />
          </g>
        )}
        {stage === 3 && (
          <g>
            <path d="M-6 0-3-60h6L6 0z" fill="var(--trunk)" />
            <g fill="var(--own-tree)">
              <circle cx="-20" cy="-70" r="24" />
              <circle cx="20" cy="-70" r="24" />
              <circle cx="0" cy="-92" r="28" />
            </g>
          </g>
        )}
        {stage >= 4 && (
          <g>
            <path d="M-10 0-5-80H5L10 0z" fill="var(--trunk)" />
            <g fill="var(--own-tree)">
              <circle cx="-36" cy="-88" r="30" />
              <circle cx="36" cy="-88" r="30" />
              <circle cx="-20" cy="-120" r="32" />
              <circle cx="20" cy="-120" r="32" />
              <circle cx="0" cy="-94" r="34" />
            </g>
            {stage === 5 && (
              <g fill="var(--fruit)">
                <circle cx="-38" cy="-90" r="6" />
                <circle cx="-14" cy="-122" r="6" />
                <circle cx="4" cy="-88" r="6" />
                <circle cx="22" cy="-126" r="6" />
                <circle cx="42" cy="-86" r="6" />
              </g>
            )}
          </g>
        )}
      </g>
    </g>
  )
}

/** The tree by itself, next to its caption. A seedling is shown larger. */
export function OwnTree() {
  const small = useProgress().tree.days < STAGES[2]
  return (
    <svg
      aria-hidden="true"
      viewBox={small ? '-45 -72 90 86' : '-95 -205 190 220'}
      className={`shrink-0 ${small ? 'h-20' : 'h-32'}`}
    >
      <GrowingTree />
    </svg>
  )
}

export function TreeCaption() {
  const { days, week, grewToday, resting } = useProgress().tree
  const hint =
    days === 0
      ? 'Học một thẻ để gieo hạt'
      : grewToday
        ? 'Hôm nay cây đã lớn thêm'
        : resting
          ? 'Cây đang nghỉ, học hôm nay để cây lớn tiếp'
          : 'Học hôm nay để cây lớn thêm'
  return (
    <div className="sign items-center gap-6 px-5 py-3 text-center sm:flex sm:text-left">
      <div>
        <strong className="title block text-lg">
          {days === 0 ? 'Cây của bạn' : `Cây của bạn: ${days} ngày học`}
        </strong>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      <ol
        className="mt-2 flex justify-center gap-1.5 text-center sm:mt-0"
        aria-label="Bảy ngày qua"
      >
        {week.map(({ date, studied }) => (
          <li key={date} className="w-8 text-xs text-muted">
            <span
              className={`mx-auto mb-0.5 grid size-6 place-items-center rounded-full ${studied ? 'bg-[#2b7a58] text-white' : 'bg-rule'}`}
            >
              {studied && <Icon name="check" />}
            </span>
            {WEEKDAYS[new Date(date).getUTCDay()]}
            <span className="sr-only">{studied ? ': có học' : ': chưa học'}</span>
          </li>
        ))}
      </ol>
      <Link to="/journey" viewTransition className="btn mt-3 max-sm:w-full sm:mt-0">
        Xem khu vườn
      </Link>
    </div>
  )
}
