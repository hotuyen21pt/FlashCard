import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DeckForm } from '../components/DeckForm'
import { CoverArt } from '../components/CoverArt'
import { Dialog } from '../components/Dialog'
import { Cat } from '../components/Cat'
import { MusicPlayer } from '../components/MusicPlayer'
import { TreeCaption } from '../components/GrowingTree'
import { Scenery } from '../components/Scenery'
import { SkinPicker } from '../components/SkinPicker'
import { Skeleton } from '../components/Skeleton'
import { ThemeToggle } from '../components/ThemeToggle'
import { Icon } from '../components/Icon'
import { api, errorText } from '../lib/api'
import { accent, accentStyle, morphStyle, pictureOf } from '../lib/accent'
import { deckName, formatDate } from '../lib/format'
import { BADGES, syncProgress, useProgress } from '../lib/progress'
import {
  hasDecks,
  isProblem,
  loadDecks,
  loadLibrary,
  putDeck,
  useDecks,
  useOnline,
} from '../lib/store'

export function Home() {
  const navigate = useNavigate()
  const decks = useDecks()
  const [rise] = useState(decks === null ? 'animate-rise' : '')
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  // Again when the connection comes back.
  const online = useOnline()
  useEffect(() => {
    setError('')
    void syncProgress()
    loadDecks()
      .then(loadLibrary)
      .catch((e) => {
        if (isProblem(e, hasDecks())) setError(errorText(e))
      })
  }, [online])

  const nextDeck = decks?.find((deck) => deck.due_count > 0)
  const due = decks?.reduce((sum, deck) => sum + deck.due_count, 0) ?? 0

  return (
    <main className="mx-auto max-w-4xl px-4 py-5">
      <Scenery />
      <header className="mb-5 flex items-center gap-3">
        <img src="/icon.svg" alt="" className="size-9 -rotate-6 max-[25rem]:hidden" />
        <h1 className="title text-2xl">Flashcard</h1>
        <p className="ml-auto hidden text-sm text-ink sm:block">Không gian học chung</p>
        <div className="ml-auto flex sm:ml-0">
          <SkinPicker />
          <MusicPlayer />
          <ThemeToggle />
        </div>
      </header>

      {error && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
      {!decks && !error && <Skeleton className="h-56" count={2} />}
      {decks && (
        <>
          <section
            style={accent('#6b4fb3')}
            className={`${rise} relative flex min-h-56 items-center overflow-hidden hero rounded-3xl p-5 sm:p-10`}
          >
            <div className="relative z-10 w-full max-w-lg">
              <p className="title w-fit text-4xl leading-tight sm:text-5xl">
                {decks.length === 0
                  ? 'Chưa có bộ thẻ nào'
                  : due > 0
                    ? `Hôm nay có ${due} thẻ cần ôn`
                    : 'Hôm nay đã ôn xong'}
              </p>
              {decks.length === 0 && (
                <p className="mt-3">Tạo bộ thẻ đầu tiên, chọn ngày rồi thêm từ bạn muốn học.</p>
              )}
              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex">
                {nextDeck && (
                  <Link
                    to={`/decks/${nextDeck.id}/study?due=1`}
                    viewTransition
                    className="btn btn-white max-sm:col-span-2 max-sm:min-h-13 max-sm:text-lg"
                  >
                    <Icon name="play" />
                    Bắt đầu ôn
                  </Link>
                )}
                <button
                  className="btn btn-stage whitespace-nowrap px-1 max-sm:gap-1.5 sm:px-4"
                  onClick={() => setCreating(true)}
                >
                  <Icon name="plus" />
                  Tạo bộ thẻ
                </button>
                <Link
                  to="/dictation"
                  viewTransition
                  className="btn btn-stage whitespace-nowrap px-1 max-sm:gap-1.5 sm:px-4"
                >
                  <Icon name="headphones" />
                  Chép chính tả
                </Link>
              </div>
            </div>
            <HeroCards />
          </section>
          <JourneyLink className={rise} />
          <ul className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {decks.map((deck, i) => (
              <li
                key={deck.id}
                className={rise}
                style={{ ...accentStyle(deck), animationDelay: `${Math.min(i, 8) * 50}ms` }}
              >
                <article className="deck h-full">
                  <div
                    style={morphStyle(deck.id)}
                    className="cover morph flex h-full min-h-40 flex-col sm:min-h-48 overflow-hidden rounded-2xl p-5 shadow-[0_14px_28px_-12px_rgb(11_16_32/.45)]"
                  >
                    <CoverArt picture={pictureOf(deck)} />
                    {/* How much of the deck is not waiting for a review. */}
                    {deck.card_count > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-1.5 bg-white/50 dark:bg-black/30"
                      >
                        <span
                          className="block h-full origin-left bg-accent-line transition-transform duration-500"
                          style={{ transform: `scaleX(${1 - deck.due_count / deck.card_count})` }}
                        />
                      </span>
                    )}
                    <p className="text-sm">{formatDate(deck.study_date)}</p>
                    <h2 className="title w-fit text-2xl leading-snug [overflow-wrap:anywhere]">
                      {/* The link covers the whole box. */}
                      <Link
                        to={`/decks/${deck.id}`}
                        viewTransition
                        className="line-clamp-3 after:absolute after:inset-0 after:rounded-2xl"
                      >
                        {deckName(deck)}
                      </Link>
                    </h2>
                    <div className="mt-auto flex min-h-11 items-center justify-between gap-2 pt-4">
                      <span>
                        {deck.card_count} thẻ
                        {deck.card_count > 0 && deck.due_count === 0 && ', đã ôn xong'}
                      </span>
                      {deck.due_count > 0 && (
                        <Link
                          to={`/decks/${deck.id}/study?due=1`}
                          viewTransition
                          className="btn btn-white relative rounded-full"
                        >
                          Ôn {deck.due_count} thẻ
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
          {/* Room to see the picture, where the user's tree grows. */}
          <div className="mt-12 flex min-h-80 items-end justify-center">
            <TreeCaption />
          </div>
        </>
      )}

      {creating && (
        <Dialog title="Tạo bộ thẻ" icon="cards" onClose={() => setCreating(false)}>
          {(close) => (
            <DeckForm
              submitLabel="Tạo bộ thẻ"
              onCancel={close}
              onSubmit={async (fields) => {
                const deck = await api.createDeck(fields)
                putDeck(deck)
                navigate(`/decks/${deck.id}`)
              }}
            />
          )}
        </Dialog>
      )}
    </main>
  )
}

/** The cat sleeps on it until something was studied today. */
function JourneyLink({ className }: { className: string }) {
  const { streak, badges, tree } = useProgress()
  const earned = BADGES.filter((badge) => badges[badge.id]).length
  return (
    <div className={`${className} relative mt-14`}>
      <span className="absolute bottom-full right-6 -mb-0.5">
        <Cat mood={tree.grewToday ? 'happy' : 'asleep'} />
      </span>
      <Link
        to="/journey"
        viewTransition
        className="sheet flex min-h-14 flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl px-4 py-3 transition hover:brightness-95 sm:px-6"
      >
        <span className="flex items-center gap-1.5 font-semibold">
          <span className="text-[#c2410c] dark:text-[#ffb15c]">
            <Icon name="flame" />
          </span>
          {streak > 0 ? `${streak} ngày liền` : 'Học hôm nay để bắt đầu chuỗi'}
        </span>
        <span className="text-muted">
          {earned} / {BADGES.length} huy hiệu
        </span>
        <span className="ml-auto flex items-center gap-1 text-sm font-medium">
          <span className="max-sm:sr-only">Hành trình của bạn</span>
          <Icon name="next" />
        </span>
      </Link>
    </div>
  )
}

const HERO_CARDS: [letter: string, color: string, place: string][] = [
  ['あ', '#17758a', 'right-52 top-12 -rotate-12'],
  ['Ă', '#c8434d', 'right-28 top-7 rotate-2'],
  ['Aa', '#2f66b0', 'right-6 top-14 rotate-12'],
]

function HeroCards() {
  return (
    <div aria-hidden="true" className="hidden md:block">
      {HERO_CARDS.map(([letter, color, place], i) => (
        <div key={letter} className={`absolute ${place}`}>
          <div
            className="animate-rise flex h-44 w-32 flex-col overflow-hidden rounded-xl bg-white shadow-xl"
            style={{ ...accent(color), animationDelay: `${150 + i * 90}ms` }}
          >
            <span className="h-7 border-b-2 border-accent" />
            <span className="m-auto font-display text-5xl font-bold text-accent">{letter}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
