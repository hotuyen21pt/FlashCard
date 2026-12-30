import { useState } from 'react'
import { formatDate, localToday } from '../lib/format'

const WEEKS = 17
const ROWS = ['T2', '', 'T4', '', 'T6', '', 'CN']
/** The least answers for each shade. */
const SHADES = [1, 10, 25, 50]
const shadeOf = (answers: number) => SHADES.findLastIndex((from) => answers >= from) + 1

/** One square for each day, darker with more answers. Weeks are columns that start on Monday. */
export function StudyCalendar({ answersOn }: { answersOn(day: string): number }) {
  const today = localToday()
  const [picked, setPicked] = useState(today)
  const weekday = (new Date(today).getUTCDay() + 6) % 7
  const weeks = Array.from({ length: WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => localToday((week - WEEKS + 1) * 7 + day - weekday)),
  )
  const past = weeks.flat().filter((day) => day <= today)
  const studied = past.filter((day) => answersOn(day) > 0)
  const total = studied.reduce((sum, day) => sum + answersOn(day), 0)

  // Which day the pointer is on. The squares are too small to be 119 buttons.
  const pick = (event: { target: EventTarget }) => {
    const day = (event.target as HTMLElement).dataset.day
    if (day) setPicked(day)
  }
  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        {WEEKS} tuần qua: {studied.length} ngày học, {total} lượt trả lời
      </p>
      <div
        className="calendar"
        aria-hidden="true"
        onPointerOver={pick}
        onPointerDown={pick}
        style={{ gridTemplateColumns: `auto repeat(${WEEKS}, minmax(0, 1fr))` }}
      >
        <span />
        {weeks.map(([monday], i) => {
          const month = monday.slice(5, 7)
          const isNew = i > 0 && weeks[i - 1][0].slice(5, 7) !== month
          return (
            <span key={monday} className="whitespace-nowrap text-xs text-muted">
              {isNew && i < WEEKS - 1 && `Th${Number(month)}`}
            </span>
          )
        })}
        {ROWS.map((name, row) => [
          <span key={`name${row}`} className="self-center pr-1 text-xs text-muted">
            {name}
          </span>,
          ...weeks.map((week) => {
            const day = week[row]
            return day > today ? (
              <span key={day} />
            ) : (
              <span
                key={day}
                data-day={day}
                data-shade={shadeOf(answersOn(day))}
                data-picked={day === picked || undefined}
                className="day"
              />
            )
          }),
        ])}
      </div>
      <div
        aria-hidden="true"
        className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm"
      >
        <p>
          <strong>{picked === today ? 'Hôm nay' : formatDate(picked)}</strong>:{' '}
          {answersOn(picked) > 0 ? `${answersOn(picked)} lượt` : 'chưa học'}
        </p>
        <p className="flex items-center gap-1 text-xs text-muted">
          Ít
          {[0, 1, 2, 3, 4].map((shade) => (
            <span key={shade} data-shade={shade} className="day size-3.5" />
          ))}
          Nhiều
        </p>
      </div>
      <ul className="sr-only">
        {studied.map((day) => (
          <li key={day}>
            {formatDate(day)}: {answersOn(day)} lượt
          </li>
        ))}
      </ul>
    </div>
  )
}
