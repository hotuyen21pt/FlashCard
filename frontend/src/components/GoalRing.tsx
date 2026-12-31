import { useState, type ReactNode } from 'react'
import { accent } from '../lib/accent'
import { GOALS, saveGoal, useProgress } from '../lib/progress'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

/** How much of today's goal is done. A press opens the choice of the goal. */
export function GoalRing() {
  const { today, goal } = useProgress()
  const [open, setOpen] = useState(false)
  const done = today >= goal
  return (
    <>
      <button
        type="button"
        style={accent('#2b7a58')}
        className="btn btn-plain gap-2 px-1.5 text-sm"
        aria-label={`Mục tiêu hôm nay: ${today} trên ${goal} thẻ. Bấm để đổi.`}
        title="Mục tiêu hôm nay"
        onClick={() => setOpen(true)}
      >
        <Ring share={today / goal}>{done ? <Icon name="check" /> : today}</Ring>
        <span className="max-sm:hidden">
          {done ? `Đạt mục tiêu ${goal} thẻ` : `${today}/${goal} thẻ hôm nay`}
        </span>
      </button>
      {open && (
        <Dialog title="Mục tiêu mỗi ngày" icon="flag" onClose={() => setOpen(false)}>
          {(close) => (
            <>
              <p>
                {done
                  ? `Hôm nay bạn đã trả lời ${today} thẻ, đủ mục tiêu rồi.`
                  : `Hôm nay bạn đã trả lời ${today} thẻ, còn ${goal - today} thẻ nữa là đủ.`}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {GOALS.map((cards) => (
                  <button
                    key={cards}
                    type="button"
                    aria-pressed={cards === goal}
                    className={`btn min-h-16 flex-col gap-0 ${cards === goal ? 'btn-primary' : ''}`}
                    onClick={() => {
                      saveGoal(cards)
                      close()
                    }}
                  >
                    <span className="font-display text-2xl font-bold leading-none">{cards}</span>
                    thẻ
                  </button>
                ))}
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}

function Ring({ share, children }: { share: number; children: ReactNode }) {
  return (
    <span className="relative grid size-9 place-items-center font-display text-sm font-bold">
      <svg
        aria-hidden="true"
        viewBox="0 0 36 36"
        fill="none"
        strokeWidth="4"
        className="absolute inset-0 -rotate-90"
      >
        <circle cx="18" cy="18" r="15.5" className="fill-paper stroke-accent-soft" />
        {share > 0 && (
          <circle
            cx="18"
            cy="18"
            r="15.5"
            pathLength="100"
            strokeDasharray={`${Math.min(100, share * 100)} 100`}
            strokeLinecap="round"
            className="animate-ring stroke-accent-line"
          />
        )}
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}
