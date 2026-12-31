import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router'
import { AccountButton } from '../components/AccountButton'
import { DeckForm } from '../components/DeckForm'
import { Dialog } from '../components/Dialog'
import { Festive } from '../components/Festive'
import { GoalRing } from '../components/GoalRing'
import { Guide } from '../components/Guide'
import { MusicPlayer } from '../components/MusicPlayer'
import { OwnTree, TreeCaption } from '../components/GrowingTree'
import { Scenery } from '../components/Scenery'
import {
  Book,
  DeskCalendar,
  GuideBook,
  Headphones,
  NewBook,
  Ornament,
  Plank,
  ShelfThing,
} from '../components/Shelf'
import { SearchField } from '../components/SearchField'
import { SortButton } from '../components/SortButton'
import { SkinPicker } from '../components/SkinPicker'
import { Skeleton } from '../components/Skeleton'
import { ThemeToggle } from '../components/ThemeToggle'
import { Wordmark } from '../components/Wordmark'
import { Icon } from '../components/Icon'
import { api, errorText, type Deck } from '../lib/api'
import { accent } from '../lib/accent'
import {
  onTiers,
  placeBook,
  readDusty,
  returnBook,
  returnedBook,
  saveDusty,
  sortByDay,
  stateOf,
} from '../lib/books'
import { perchesChanged, useCat } from '../lib/cat'
import { searchable } from '../lib/diff'
import { useBookDrag } from '../lib/drag'
import { deckName } from '../lib/format'
import { useMedia } from '../lib/media'
import { syncProgress, useProgress } from '../lib/progress'
import {
  hasDecks,
  isProblem,
  loadDecks,
  loadLibrary,
  putDeck,
  useDecks,
  useOnline,
} from '../lib/store'

/** What fits on one tier, on a phone and on wider screens. */
const PER_TIER = [4, 7]
const MIN_TIERS = 2

/** What was found stands together, from the first tier on. */
function tiersFound(decks: Deck[], perTier: number) {
  const count = Math.max(MIN_TIERS, Math.ceil(decks.length / perTier))
  return Array.from({ length: count }, (_, i) => decks.slice(i * perTier, (i + 1) * perTier))
}

/** Every book moves to its new place, where the browser can do that. */
function moveBooks(change: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change()
  } else {
    document.startViewTransition(() => flushSync(change))
  }
}

/** After this many days the companion says that it missed the user. */
const MISSED_DAYS = 2

export function Home() {
  const navigate = useNavigate()
  const known = useDecks()
  const { streak, tree, today, goal, shelf, away } = useProgress()
  const perTier = PER_TIER[useMedia('(min-width: 40rem)') ? 1 : 0]
  const tiers = known && onTiers(known, shelf, perTier)
  const decks = tiers && tiers.flat()
  const [rise, setRise] = useState(known === null ? 'animate-rise' : '')
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [guide, setGuide] = useState(false)
  const [query, setQuery] = useState('')
  const wanted = searchable(query)
  const found = decks?.filter((deck) => searchable(deckName(deck)).includes(wanted)) ?? []

  const bookcase = useRef<HTMLElement>(null)
  const held = useBookDrag({
    shelf: bookcase,
    rows: (tiers ?? []).map((row) => row.map((deck) => deck.id)),
    room: perTier,
    enabled: !wanted,
    ready: decks !== null,
    onDrop: (rows, id) => {
      setRise('')
      placeBook(rows, id, shelf?.pinned ?? [])
    },
  })
  const shown = held
    ? held.rows.map((row) => row.map((id) => decks!.find((deck) => deck.id === id)!))
    : tiers
  /** The place for the next book is on the lowest tier that has room. */
  const newOn = shown?.findLastIndex((row) => row.length < perTier)
  // The companion may sit on a book that moved or is not shown now.
  useLayoutEffect(perchesChanged, [
    wanted,
    shown?.map((row) => row.map((deck) => deck.id)).join('|'),
  ])

  const [returned] = useState(returnedBook)
  useEffect(() => returnBook(null), [])

  const [wasDusty] = useState(readDusty)
  useEffect(() => {
    if (known) saveDusty(known.map(({ id }) => id).filter((id) => stateOf(id).dusty))
  }, [known])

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

  // It sleeps until something was studied today, unless it misses the user.
  const resting = away >= MISSED_DAYS ? 'waiting' : 'asleep'
  useCat(today >= goal ? 'happy' : tree.grewToday ? 'calm' : resting)

  // The deck with the most to do comes first in the button; the shelf keeps its order.
  const nextDeck = decks
    ?.filter((deck) => deck.due_count > 0)
    .reduce<Deck | undefined>((a, b) => (a && a.due_count >= b.due_count ? a : b), undefined)
  const wide = useMedia('(min-width: 64rem)')
  const due = decks?.reduce((sum, deck) => sum + deck.due_count, 0) ?? 0

  const sorter = known && known.length > 1 && (
    <SortButton
      onSort={(newestFirst) => {
        setRise('')
        moveBooks(() => sortByDay(known, shelf?.pinned ?? [], newestFirst))
      }}
    />
  )

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="mx-auto w-full max-w-6xl px-4 pt-2 sm:pt-5">
        <Scenery />
        <header className="mb-2 flex sm:mb-5 items-center gap-3">
          <img src="/icon.svg" alt="" className="size-9 min-[24rem]:max-[28rem]:hidden" />
          <Wordmark className="text-2xl max-[24rem]:sr-only sm:text-3xl" />
          <div className="ml-auto flex max-[22.5rem]:-mr-2">
            <GoalRing />
            <SkinPicker />
            <MusicPlayer />
            <ThemeToggle />
            <AccountButton />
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
            <div className="grid grid-cols-1 gap-x-10 gap-y-4 sm:gap-y-12 lg:grid-cols-[minmax(0,1fr)_38rem]">
              <section style={accent('#6b4fb3')} className={`${rise} sm:pt-4 lg:pt-16`}>
                <Headline empty={decks.length === 0} due={due} />
                {decks.length === 0 && (
                  <p className="mt-3">Tạo bộ thẻ đầu tiên, chọn ngày rồi thêm từ bạn muốn học.</p>
                )}
                {/* Side by side on phones, to leave the screen to the bookcase. */}
                <div className="mt-2.5 max-sm:flex max-sm:gap-2 sm:mt-0">
                  {nextDeck && (
                    <div className="flex shrink-0 items-start gap-x-4 sm:mt-6 sm:items-center">
                      <Link
                        to={`/decks/${nextDeck.id}/study?due=1`}
                        viewTransition
                        className="btn btn-go min-h-12 shrink-0 px-5 max-[22.5rem]:px-3.5 sm:min-h-14 sm:px-8 sm:text-lg"
                      >
                        <Icon name="play" />
                        Bắt đầu ôn
                      </Link>
                      <p className="min-w-0 text-ink max-sm:hidden">
                        {nextDeck.due_count} thẻ trong <strong>{deckName(nextDeck)}</strong>
                      </p>
                    </div>
                  )}
                  {decks.length > 0 && (
                    <div className="flex min-w-0 items-start gap-2 max-sm:flex-1 sm:mt-6">
                      <form
                        role="search"
                        className="min-w-0 max-w-md flex-1"
                        onSubmit={(event) => {
                          event.preventDefault()
                          if (wanted && found.length > 0) navigate(`/decks/${found[0].id}`)
                        }}
                      >
                        <SearchField
                          label="Tìm sách theo tên"
                          placeholder="Tìm sách"
                          value={query}
                          onChange={(value) => {
                            setQuery(value)
                            // Books that come back are simply there.
                            setRise('')
                          }}
                          className="rounded-lg"
                        />
                        <p role="status" className="mt-2 min-h-6 px-4 text-sm font-medium">
                          {wanted &&
                            (found.length > 0
                              ? `Tìm thấy ${found.length} cuốn`
                              : 'Không có cuốn nào khớp')}
                        </p>
                      </form>
                      {perTier > PER_TIER[0] && sorter}
                    </div>
                  )}
                </div>
              </section>
              <section ref={bookcase} className="bookcase" aria-label="Kệ sách">
                {/* The companion sits here until someone moves it: in sight, and clear of the text. */}
                <span
                  aria-hidden="true"
                  className="bookcase-top"
                  data-perch="case"
                  data-perch-at={wide ? 0.2 : 0.9}
                />
                {perTier === PER_TIER[0] && !wanted && sorter}
                <Festive />
                {(wanted ? tiersFound(found, perTier) : shown!).map((places, i) => (
                  <ul key={i} data-tier={i} className="tier" aria-label={`Tầng ${i + 1}`}>
                    {places.map((deck) => (
                      <Book
                        key={deck.id}
                        deck={deck}
                        className={rise}
                        pinned={shelf?.pinned.includes(deck.id) ?? false}
                        held={held?.id === deck.id}
                        wasDusty={wasDusty.includes(deck.id)}
                        returned={returned === deck.id}
                      />
                    ))}
                    {!wanted && i === newOn && <NewBook onClick={() => setCreating(true)} />}
                    {[2, 4].map(
                      (space, kind) =>
                        perTier - places.length - (!wanted && i === newOn ? 1 : 0) >= space && (
                          <Ornament key={space} kind={i + kind} />
                        ),
                    )}
                    <Plank name={`tier-${i}`} />
                  </ul>
                ))}
                <ul className="tier tier-low" aria-label="Góc học thêm">
                  <ShelfThing to="/dictation" label="Chép chính tả">
                    <Headphones />
                  </ShelfThing>
                  <ShelfThing to="/journey" label="Hành trình">
                    <DeskCalendar streak={streak} />
                  </ShelfThing>
                  <GuideBook onClick={() => setGuide(true)} />
                  <Plank name="tier-low" />
                </ul>
              </section>
            </div>
          </>
        )}

        {guide && <Guide onClose={() => setGuide(false)} />}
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
      </div>
      {decks && (
        <div className="ground">
          <OwnTree />
          <TreeCaption />
        </div>
      )}
    </main>
  )
}

function Headline({ empty, due }: { empty: boolean; due: number }) {
  return (
    <p
      className={`headline w-fit max-w-xl text-[min(5.9vw,1.75rem)] leading-[1.15] sm:text-6xl ${empty ? 'lg:text-[2.5rem] xl:text-5xl' : 'lg:text-5xl xl:text-6xl'}`}
    >
      {!empty && <span className="headline-lead">{due > 0 ? 'Hôm nay có' : 'Hôm nay'}</span>}{' '}
      <span className="headline-main">
        {due > 0 && <span className="headline-number">{due}</span>}{' '}
        <span className="title headline-rest">
          {empty ? 'Kệ sách còn trống' : due > 0 ? 'thẻ cần ôn' : 'đã ôn xong'}
        </span>
      </span>
    </p>
  )
}
