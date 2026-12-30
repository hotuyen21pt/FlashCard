import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DeckForm } from '../components/DeckForm'
import { Dialog } from '../components/Dialog'
import { MusicPlayer } from '../components/MusicPlayer'
import { TreeCaption } from '../components/GrowingTree'
import { Scenery } from '../components/Scenery'
import { Skeleton } from '../components/Skeleton'
import { ThemeToggle } from '../components/ThemeToggle'
import { Icon } from '../components/Icon'
import { api, errorText } from '../lib/api'
import { accent, accentStyle, morphStyle } from '../lib/accent'
import { deckName, formatDate } from '../lib/format'
import { loadDecks, prefetchDeck, putDeck, useDecks } from '../lib/store'

/** Decks to load ahead, one after the other, so that opening one is instant. */
const PREFETCH = 6

export function Home() {
  const navigate = useNavigate()
  const decks = useDecks()
  const [rise] = useState(decks === null ? 'animate-rise' : '')
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let left = false
    async function load() {
      try {
        const loaded = await loadDecks()
        const due = loaded.filter((deck) => deck.due_count > 0)
        const rest = loaded.filter((deck) => deck.due_count === 0)
        for (const deck of [...due, ...rest].slice(0, PREFETCH)) {
          if (left) return
          await prefetchDeck(deck.id)
        }
      } catch (e) {
        setError(errorText(e))
      }
    }
    void load()
    return () => {
      left = true
    }
  }, [])

  const nextDeck = decks?.find((deck) => deck.due_count > 0)
  const due = decks?.reduce((sum, deck) => sum + deck.due_count, 0) ?? 0

  return (
    <main className="mx-auto max-w-4xl px-4 py-5">
      <Scenery />
      <header className="mb-5 flex items-center gap-3">
        <img src="/icon.svg" alt="" className="size-9 -rotate-6" />
        <h1 className="title text-2xl">Flashcard</h1>
        <p className="ml-auto hidden text-sm text-ink sm:block">Không gian học chung</p>
        <div className="ml-auto flex sm:ml-0">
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
            className={`${rise} relative flex min-h-56 items-center overflow-hidden hero rounded-3xl p-6 sm:p-10`}
          >
            <div className="relative z-10 max-w-md">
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
              <div className="mt-6 flex flex-wrap gap-3">
                {nextDeck && (
                  <Link
                    to={`/decks/${nextDeck.id}/study?due=1`}
                    viewTransition
                    className="btn border-white bg-white text-[#111111] hover:bg-white/90"
                  >
                    <Icon name="play" />
                    Bắt đầu ôn
                  </Link>
                )}
                <button className="btn btn-stage" onClick={() => setCreating(true)}>
                  <Icon name="plus" />
                  Tạo bộ thẻ
                </button>
                <Link to="/dictation" viewTransition className="btn btn-stage">
                  <Icon name="headphones" />
                  Chép chính tả
                </Link>
              </div>
            </div>
            <HeroCards />
          </section>
          <ul className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {decks.map((deck, i) => (
              <li
                key={deck.id}
                className={rise}
                onPointerEnter={() => prefetchDeck(deck.id)}
                onFocus={() => prefetchDeck(deck.id)}
                style={{ ...accentStyle(deck.id), animationDelay: `${Math.min(i, 8) * 50}ms` }}
              >
                <article className="deck h-full">
                  <div
                    style={morphStyle(deck.id)}
                    className="cover morph flex h-full min-h-40 flex-col sm:min-h-48 overflow-hidden rounded-2xl p-5 shadow-[0_14px_28px_-12px_rgb(11_16_32/.45)]"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-10 right-1 font-display text-[10rem] font-bold leading-none text-on-fill/10"
                    >
                      {deckName(deck).charAt(0).toUpperCase()}
                    </span>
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
                      <span>{deck.card_count} thẻ</span>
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
