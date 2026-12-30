import { useEffect } from 'react'
import { Link } from 'react-router'
import { Flower } from '../components/Flower'
import { Icon, type IconName } from '../components/Icon'
import { MusicPlayer } from '../components/MusicPlayer'
import { Scenery } from '../components/Scenery'
import { StudyCalendar } from '../components/StudyCalendar'
import { ThemeToggle } from '../components/ThemeToggle'
import { accent } from '../lib/accent'
import { deckName, formatDate } from '../lib/format'
import { BADGES, plantSize, syncProgress, useProgress } from '../lib/progress'
import { loadDecks, useDecks, useOnline } from '../lib/store'

const SIZES = ['Mầm non', 'Đã nở hoa', 'Nở rộ']

/** The garden, the calendar and the badges. */
export function Journey() {
  const progress = useProgress()
  const decks = useDecks()
  const online = useOnline()
  useEffect(() => {
    void syncProgress()
    loadDecks().catch(() => {}) // Only the names of the plants need it.
  }, [online])

  const earned = BADGES.filter((badge) => progress.badges[badge.id])
  const facts: [icon: IconName, color: string, value: number, label: string][] = [
    ['flame', '#c8434d', progress.streak, 'ngày liền'],
    ['check', '#2b7a58', progress.right, 'lần nhớ đúng'],
    ['bolt', '#a86608', progress.best_combo, 'kỷ lục đúng liền'],
  ]
  return (
    <main className="mx-auto max-w-4xl px-4 pb-10 pt-5" style={accent('#2b7a58')}>
      <Scenery />
      <div className="mb-3 flex items-center justify-between">
        <Link to="/" viewTransition className="btn btn-plain -ml-4">
          <Icon name="back" />
          Tất cả bộ thẻ
        </Link>
        <div className="flex">
          <MusicPlayer />
          <ThemeToggle />
        </div>
      </div>
      <h1 className="title mb-4 w-fit text-4xl">Hành trình</h1>

      <ul className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {facts.map(([icon, color, value, label]) => (
          <li
            key={label}
            style={accent(color)}
            className="sheet animate-rise rounded-2xl p-3 sm:p-5"
          >
            <span className="text-accent-line">
              <Icon name={icon} />
            </span>
            <strong className="mt-1 block font-display text-3xl sm:text-4xl">{value}</strong>
            <span className="text-sm text-muted">{label}</span>
          </li>
        ))}
      </ul>

      <section className="sheet mt-4 overflow-hidden rounded-2xl">
        <div className="p-4 pb-0 sm:p-6 sm:pb-0">
          <h2 className="title w-fit text-2xl">Khu vườn</h2>
          <p className="text-sm text-muted">
            Học xong một bộ thẻ là có một cây hoa. Học lại vào ngày khác thì cây lớn thêm.
          </p>
        </div>
        {decks?.length === 0 && <p className="p-4 sm:px-6">Chưa có bộ thẻ nào để trồng.</p>}
        <ul className="garden">
          {decks?.map((deck) => {
            const plant = progress.plants.find((p) => p.deck_id === deck.id)
            return (
              <li key={deck.id} className="min-w-0 text-center">
                <svg aria-hidden="true" viewBox="-40 -72 80 84" className="mx-auto h-24">
                  <ellipse cy="4" rx="26" ry="7" fill="var(--soil)" />
                  {plant && <Flower plant={plant} />}
                </svg>
                <Link
                  to={`/decks/${deck.id}`}
                  viewTransition
                  className="flex min-h-11 flex-col justify-center rounded-lg text-sm font-medium text-on-fill hover:underline"
                >
                  <span className="truncate">{deckName(deck)}</span>
                  <span className="text-xs font-normal">
                    {plant ? SIZES[plantSize(plant)] : 'Chưa học xong'}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <section className="sheet min-w-0 rounded-2xl p-4 sm:p-6">
          <h2 className="title w-fit text-2xl">Lịch học</h2>
          <StudyCalendar answersOn={progress.answersOn} />
        </section>
        <section className="sheet rounded-2xl p-4 sm:p-6">
          <h2 className="title w-fit text-2xl">Huy hiệu</h2>
          <p className="mb-4 text-sm text-muted">
            Đã có {earned.length} / {BADGES.length}
          </p>
          <ul className="grid grid-cols-3 gap-x-2 gap-y-4 text-center">
            {BADGES.map(({ id, icon, color, name, how }) => {
              const day = progress.badges[id]
              return (
                <li key={id} style={accent(color)}>
                  <span className={`medal mx-auto size-14 ${day ? '' : 'medal-locked'}`}>
                    <Icon name={day ? icon : 'lock'} />
                  </span>
                  <strong className="mt-1.5 block text-sm leading-tight">{name}</strong>
                  <span className="mt-0.5 block text-xs text-muted">
                    {day ? formatDate(day) : how}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </main>
  )
}
