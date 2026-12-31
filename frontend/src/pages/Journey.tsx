import { useEffect } from 'react'
import { Link } from 'react-router'
import { Flower } from '../components/Flower'
import { Icon } from '../components/Icon'
import { Notebook } from '../components/Notebook'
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
  const planted = (decks ?? []).flatMap((deck) => {
    const plant = progress.plants.find((p) => p.deck_id === deck.id)
    return plant ? [{ deck, plant }] : []
  })
  const left = (decks?.length ?? 0) - planted.length
  return (
    <main className="mx-auto max-w-5xl px-4 pb-10 pt-5" style={accent('#2b7a58')}>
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
      <h1 className="title w-fit text-5xl sm:text-7xl">Hành trình</h1>
      <p className="mt-2 max-w-xl text-lg">
        <strong>{progress.streak} ngày liền</strong>, <strong>{progress.right} lần nhớ đúng</strong>
        , kỷ lục <strong>{progress.best_combo} thẻ đúng liên tiếp</strong>.
      </p>

      <section aria-labelledby="garden" className="garden-land">
        <h2 id="garden" className="sr-only">
          Khu vườn
        </h2>
        <ul className="garden">
          {planted.map(({ deck, plant }) => (
            <li key={deck.id} className="min-w-0 text-center">
              <svg aria-hidden="true" viewBox="-40 -72 80 84" className="mx-auto h-24">
                <ellipse cy="4" rx="26" ry="7" fill="var(--soil)" />
                <Flower plant={plant} />
              </svg>
              <Link to={`/decks/${deck.id}`} viewTransition className="plant-label">
                <span className="truncate">{deckName(deck)}</span>
                <span className="text-xs font-normal">{SIZES[plantSize(plant)]}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="garden-ground">
          Học xong một bộ thẻ là có một cây hoa. Học lại vào ngày khác thì cây lớn thêm.
          {left > 0 && ` Còn ${left} bộ chưa học xong.`}
        </p>
      </section>

      <Notebook
        className="mt-14"
        rightLabel="Huy hiệu"
        left={
          <div className="px-5 pb-5 pt-8 sm:p-8">
            <h2 className="title w-fit text-2xl">Lịch học</h2>
            <StudyCalendar answersOn={progress.answersOn} />
          </div>
        }
        right={
          <div className="p-5 sm:p-8">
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
          </div>
        }
      />
    </main>
  )
}
