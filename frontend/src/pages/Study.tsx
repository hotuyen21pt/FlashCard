import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { CardForm } from '../components/CardForm'
import { ClosingBook } from '../components/ClosingBook'
import { ComboBurst, ComboCount, comboLevel } from '../components/Combo'
import { Confetti } from '../components/Confetti'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Dialog } from '../components/Dialog'
import { exitTime, FlipCard, type Exit } from '../components/FlipCard'
import { ListenCard } from '../components/ListenCard'
import { Menu, type MenuItem } from '../components/Menu'
import { MusicPlayer } from '../components/MusicPlayer'
import { QuizCard } from '../components/QuizCard'
import { SpeakCard } from '../components/SpeakCard'
import { ReminderOffer } from '../components/Reminders'
import { Result } from '../components/Result'
import { Scenery } from '../components/Scenery'
import { Skeleton } from '../components/Skeleton'
import { ThemeToggle } from '../components/ThemeToggle'
import { SoundIcon } from '../components/Wave'
import { Icon } from '../components/Icon'
import { api, errorText, OfflineError, type Card, type Rating } from '../lib/api'
import { accent, accentStyle } from '../lib/accent'
import { feedback } from '../lib/feedback'
import { waterTree } from '../lib/garden'
import { recordAnswer, recordFinish } from '../lib/progress'
import { readPref } from '../lib/prefs'
import { useCat } from '../lib/cat'
import { useLook } from '../lib/look'
import { shuffle } from '../lib/shuffle'
import { deckName } from '../lib/format'
import { RATINGS } from '../lib/ratings'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'
import {
  freshDeck,
  knownDeck,
  loadDeck,
  patchCards,
  releaseReview,
  saveReview,
  undoReview,
  useDeck,
  useHeldReview,
  useOnline,
} from '../lib/store'

const AUTO_READ_KEY = 'flashcard.autoRead'

/** Everything as it was before an answer. */
interface Before {
  card: Card
  queue: Card[]
  index: number
  tally: Partial<Record<Rating, number>>
  run: { answers: number; right: boolean; combo: number }
  hard: Card[]
  /** The rating, when one was saved. */
  review: string | null
  /** Takes the answer out of the progress. */
  revert(): void
}

const inOrder = (cards: Card[]) => (readPref('shuffle', false) ? shuffle(cards) : cards)

export function Study() {
  const id = useParams().id!
  const [params] = useSearchParams()
  const dueOnly = params.has('due')
  const mode = params.get('mode') ?? 'flip'
  const [reverse] = useState(() => readPref('reverse', false))
  const deck = useDeck(id)
  const { cat } = useLook()
  // The cards of this session. Later changes to the deck do not reorder it.
  const start = (cards: Card[]) => inOrder(dueOnly ? cards.filter((card) => card.is_due) : cards)
  const [started, setStarted] = useState(() => freshDeck(id) !== null)
  const [queue, setQueue] = useState<Card[]>(() => start(freshDeck(id)?.cards ?? []))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [message, setMessage] = useState('')
  const [dialog, setDialog] = useState<'add' | 'edit' | 'delete' | null>(null)
  const [exit, setExit] = useState<Exit | null>(null)
  const [cameBack, setCameBack] = useState(false)
  const [tally, setTally] = useState<Partial<Record<Rating, number>>>({})
  /** The latest answer, and how many were right in a row. */
  const [run, setRun] = useState({ answers: 0, right: true, combo: 0 })
  /** Forgotten or difficult cards, for the summary. */
  const [hard, setHard] = useState<Card[]>([])
  const [before, setBefore] = useState<Before | null>(null)
  const heldReview = useHeldReview()
  const canUndo = before !== null && (before.review === null || before.review === heldReview)
  const [startedAt, setStartedAt] = useState(Date.now)
  const leaving = useRef(false)
  const [autoRead, setAutoRead] = useState(() => localStorage.getItem(AUTO_READ_KEY) === '1')

  // Again when the connection comes back.
  const online = useOnline()
  useEffect(() => {
    if (!started) {
      setMessage('')
      loadDeck(id)
        .catch((e) => {
          const copy = knownDeck(id)
          if (copy && e instanceof OfflineError) return copy
          throw e
        })
        .then(
          (loaded) => {
            setQueue(start(loaded.cards))
            setStarted(true)
          },
          (e) => setMessage(errorText(e)),
        )
    }
  }, [id, online])
  useEffect(() => stopSpeaking, [id])
  useEffect(() => releaseReview, [id])

  const card = queue[index] as Card | undefined
  useCat(
    run.answers === 0 ? 'calm' : run.right ? 'happy' : 'oops',
    `${run.answers} ${!card}`,
    card ? Math.min(1, (index + 1) / queue.length) : undefined,
  )
  // What the user sees. With "reverse" on, the two sides trade places.
  const view = card && (reverse ? { ...card, front: card.back, back: card.front } : card)
  const viewDeck =
    deck && reverse ? { ...deck, front_lang: deck.back_lang, back_lang: deck.front_lang } : deck
  const text = flipped ? view?.back : view?.front
  const lang = flipped ? viewDeck?.back_lang : viewDeck?.front_lang

  const finished = started && !card && queue.length > 0
  useEffect(() => {
    if (!finished) return
    waterTree()
    if (deck && Object.keys(tally).length > 0) recordFinish(deck)
    feedback.done()
  }, [finished])

  function flip() {
    if (leaving.current) return
    feedback.flip()
    setFlipped((old) => !old)
  }

  const goTo = useCallback((next: number) => {
    stopSpeaking()
    setMessage('')
    setFlipped(false)
    setIndex(next)
    setExit(null)
    leaving.current = false
  }, [])

  /** Plays the card's way out, then shows the next or previous one. */
  const leave = useCallback(
    (how: Exit) => {
      if (leaving.current) return
      leaving.current = true
      stopSpeaking()
      setExit(how)
      setCameBack(how === 'previous')
      setTimeout(() => goTo(how === 'previous' ? index - 1 : index + 1), exitTime(how))
    },
    [goTo, index],
  )

  const read = useCallback(() => {
    if (text && lang) setMessage(speak(text, lang) ?? '')
  }, [text, lang])

  const SpokenCard = mode === 'speak' ? SpeakCard : ListenCard
  const alwaysReads = mode === 'listen' || mode === 'speak'
  const autoReads = alwaysReads || autoRead
  useEffect(() => {
    if (canSpeak && autoReads && !dialog) read()
    // index: two cards in a row can have the same text.
  }, [autoReads, dialog, read, index])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const typing = (event.target as Element).closest?.('input, textarea')
      if (event.key.toLowerCase() === 'z' && !dialog && !typing && !event.altKey) takeBack()
      if (dialog || !card || mode !== 'flip') return
      // The arrows belong to the volume or the menu while it is open.
      if (document.querySelector(':popover-open')) return
      if (event.key === 'ArrowRight') leave('next')
      if (event.key === 'ArrowLeft' && index > 0) leave('previous')
      if (event.key === ' ' && event.target === document.body) {
        event.preventDefault()
        flip()
      }
      const rating = RATINGS[Number(event.key) - 1]
      if (flipped && rating && !event.ctrlKey && !event.altKey && !event.metaKey) rate(rating.value)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, dialog, flipped, index, leave, mode, before, canUndo])

  /** The next card does not wait for the server; the store saves in the background. */
  function record(rating: Rating) {
    if (!card) return
    const review = saveReview(card, rating)
    const rated = { ...card, is_due: rating === 'again' }
    setQueue((old) => {
      const next = old.map((c) => (c.id === card.id ? rated : c))
      // A forgotten card comes back at the end of this session.
      return rating === 'again' ? [...next, rated] : next
    })
    count(rating, review)
  }

  function count(rating: Rating, review: string | null = null) {
    const right = rating !== 'again'
    const combo = right ? run.combo + 1 : 0
    setRun({ answers: run.answers + 1, right, combo })
    const revert = recordAnswer(right, combo)
    setBefore({ card: card!, queue, index, tally, run, hard, review, revert })
    if (rating === 'again' || rating === 'hard') {
      setHard((old) => (old.some((c) => c.id === card!.id) ? old : [...old, card!]))
    }
    if (comboLevel(combo) > 0) feedback.combo(comboLevel(combo))
    setTally((old) => ({ ...old, [rating]: (old[rating] ?? 0) + 1 }))
  }

  function rate(rating: Rating) {
    if (leaving.current) return
    record(rating)
    feedback.rate(rating)
    leave(rating)
  }

  /** Back to the card that was answered last, as if it had no answer yet. */
  function takeBack() {
    if (!before || !canUndo || leaving.current) return
    setBefore(null)
    if (before.review && !undoReview(before.review, before.card)) return
    before.revert()
    feedback.flip()
    setQueue(before.queue)
    setTally(before.tally)
    setRun(before.run)
    setHard(before.hard)
    setCameBack(true)
    goTo(before.index)
    setFlipped(mode === 'flip')
  }

  /** After a quiz or listening answer. */
  function finish(correct: boolean) {
    // Extra practice must not push a card that is not due further away.
    if (correct && !card?.is_due) count('good')
    else record(correct ? 'good' : 'again')
    goTo(index + 1)
  }

  async function remove() {
    if (!card) return
    await api.deleteCard(card.id)
    patchCards(id, (cards) => cards.filter((c) => c.id !== card.id))
    const seen = queue.slice(0, index).filter((c) => c.id !== card.id).length
    setQueue(queue.filter((c) => c.id !== card.id))
    setHard((old) => old.filter((c) => c.id !== card.id))
    setBefore(null)
    setCameBack(false)
    goTo(seen)
  }

  if (!deck || !viewDeck || !started) {
    return (
      <main className="mx-auto max-w-xl px-4 py-6">
        {message ? (
          <p role="alert" className="text-red">
            {message}
          </p>
        ) : (
          <Skeleton className="mt-24 h-96" />
        )}
      </main>
    )
  }

  const busy = exit !== null
  const done = (index + 1) / queue.length
  const actions: MenuItem[] = [
    { icon: 'plus', label: 'Thêm thẻ', disabled: busy, onClick: () => setDialog('add') },
  ]
  if (card) {
    actions.push(
      { icon: 'edit', label: 'Sửa thẻ này', disabled: busy, onClick: () => setDialog('edit') },
      {
        icon: 'trash',
        label: 'Xóa thẻ này',
        danger: true,
        disabled: busy,
        onClick: () => setDialog('delete'),
      },
    )
  }

  return (
    <div style={accentStyle(deck)} className="stage overflow-x-clip">
      <Scenery plain />
      <main
        className={`relative mx-auto flex h-dvh max-w-xl flex-col px-4 pt-4 lg:max-w-3xl ${mode === 'flip' ? '' : 'pb-[max(1rem,env(safe-area-inset-bottom))]'}`}
      >
        <header className="flex items-center gap-1.5">
          <Link
            to={`/decks/${id}`}
            viewTransition
            className="btn btn-plain -ml-2 px-2.5"
            aria-label="Về bộ thẻ"
          >
            <Icon name="back" />
          </Link>
          <div className="mx-1 min-w-0 flex-1">
            <h1 className="text-lg leading-snug">
              <span className="title block w-fit max-w-full truncate">{deckName(deck)}</span>
            </h1>
            {card && (
              <div className="flex min-h-6 items-center gap-2">
                <p className="text-sm">
                  Thẻ {index + 1} / {queue.length}
                </p>
                <ComboCount combo={run.combo} />
              </div>
            )}
          </div>
          <MusicPlayer />
          <ThemeToggle />
          <Menu items={actions}>
            {canSpeak && !alwaysReads && (
              <label className="btn btn-plain w-full justify-start px-3">
                <input
                  type="checkbox"
                  className="size-5 accent-(--accent)"
                  checked={autoRead}
                  onChange={(e) => {
                    setAutoRead(e.target.checked)
                    localStorage.setItem(AUTO_READ_KEY, e.target.checked ? '1' : '0')
                    if (!e.target.checked) stopSpeaking()
                  }}
                />
                Tự đọc mỗi thẻ
              </label>
            )}
          </Menu>
        </header>

        {card && view ? (
          <>
            {/* The cat walks along the bar with the user. */}
            <div
              className={`relative mb-4 ${cat ? 'mt-10' : 'mt-3'}`}
              data-perch="progress"
              data-perch-at="0"
            >
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-on-fill/20">
                <div
                  className="h-full origin-left rounded-full bg-accent-line transition-transform duration-500 ease-settle"
                  style={{ transform: `scaleX(${done})` }}
                />
              </div>
              <ComboBurst combo={run.combo} />
            </div>
            {mode === 'flip' ? (
              <>
                <div className="mb-8 max-h-[34rem] min-h-0 flex-1">
                  <FlipCard
                    key={`${index}-${card.id}`}
                    card={view}
                    deck={viewDeck}
                    flipped={flipped}
                    exit={exit}
                    next={queue
                      .slice(index + 1, index + 5)
                      .map(({ front, back }) => (reverse ? back : front))}
                    cameBack={cameBack}
                    canGoBack={index > 0}
                    onFlip={flip}
                    onNext={() => leave('next')}
                    onPrevious={() => leave('previous')}
                  />
                </div>

                <div className="relative mt-3 flex items-center justify-center gap-2">
                  {canUndo && (
                    <button
                      className="btn btn-plain absolute left-0 animate-pop rounded-full px-3"
                      disabled={busy}
                      aria-label="Hoàn tác lần chấm vừa rồi"
                      title="Hoàn tác lần chấm vừa rồi (phím Z)"
                      onClick={takeBack}
                    >
                      <Icon name="undo" />
                      <span className="max-sm:hidden">Hoàn tác</span>
                    </button>
                  )}
                  <button
                    className="btn btn-plain rounded-full px-4"
                    disabled={index === 0}
                    aria-label="Thẻ trước"
                    onClick={() => leave('previous')}
                  >
                    <Icon name="back" />
                  </button>
                  {canSpeak && (
                    <button className="btn btn-plain rounded-full px-4" onClick={read}>
                      <SoundIcon />
                      Nghe
                    </button>
                  )}
                  <button
                    className="btn btn-plain rounded-full px-4"
                    aria-label="Thẻ tiếp theo"
                    onClick={() => leave('next')}
                  >
                    <Icon name="next" />
                  </button>
                </div>

                {/* The height is fixed so that the card does not jump on a flip. */}
                <div className="mt-2 min-h-22 shrink-0">
                  {flipped ? (
                    <div className="ratings" role="group" aria-label="Bạn nhớ thẻ này thế nào?">
                      {RATINGS.map(({ value, label, color }, i) => (
                        <button
                          key={value}
                          className="rating"
                          style={{ ...accent(color), animationDelay: `${i * 45}ms` }}
                          disabled={busy}
                          onClick={() => rate(value)}
                        >
                          {label}
                          <span aria-hidden="true" className="key">
                            {i + 1}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="pt-2 text-center text-sm">
                      <span className="pointer-fine:hidden">
                        Chạm để lật, lướt sang trái để qua thẻ mới
                      </span>
                      <span className="hidden pointer-fine:inline">
                        Phím cách để lật, phím ← → để đổi thẻ, phím 1–4 để chấm
                      </span>
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto pt-1">
                {mode === 'quiz' ? (
                  <QuizCard
                    key={`${index}-${view.front}-${view.back}`}
                    card={view}
                    deck={viewDeck}
                    others={deck.cards
                      .filter((c) => c.id !== card.id)
                      .map((c) => (reverse ? c.front : c.back))}
                    active={!dialog}
                    onDone={finish}
                  />
                ) : (
                  <SpokenCard
                    key={`${index}-${view.front}-${view.back}`}
                    card={view}
                    deck={viewDeck}
                    onRead={read}
                    onDone={finish}
                  />
                )}
                <div className="mt-2 flex">
                  {canUndo && (
                    <button className="btn btn-plain flex-1 text-on-fill" onClick={takeBack}>
                      <Icon name="undo" />
                      Hoàn tác
                    </button>
                  )}
                  <button
                    className="btn btn-plain flex-1 text-on-fill"
                    disabled={busy}
                    onClick={() => goTo(index + 1)}
                  >
                    Bỏ qua thẻ này
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {queue.length > 0 && <Confetti />}
            {Object.keys(tally).length > 0 && (
              <ClosingBook
                deck={deck}
                cards={queue.filter((c, i) => queue.findIndex(({ id }) => id === c.id) === i)}
              />
            )}
            <div
              data-perch="result"
              data-perch-at="0.85"
              className="animate-rise m-auto w-full max-w-md rounded-3xl bg-paper p-6 text-center text-ink shadow-[0_24px_50px_-20px_rgb(11_16_32/.55)] sm:p-8"
            >
              <p className="title mx-auto w-fit text-4xl">
                {queue.length > 0 ? 'Đã xem hết thẻ' : 'Không có thẻ nào để học'}
              </p>
              <Result
                tally={tally}
                hard={hard.map((c) => (reverse ? c.back : c.front))}
                startedAt={startedAt}
              />
              {canUndo && (
                <button className="btn btn-plain mt-2" onClick={takeBack}>
                  <Icon name="undo" />
                  Hoàn tác lần chấm cuối
                </button>
              )}
              {Object.keys(tally).length > 0 && <ReminderOffer />}
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                {queue.length > 0 && (
                  <button
                    className="btn btn-primary min-h-12 flex-1"
                    onClick={() => {
                      setQueue(inOrder(queue.filter((c, i) => queue.indexOf(c) === i)))
                      setTally({})
                      setHard([])
                      setBefore(null)
                      releaseReview()
                      setStartedAt(Date.now())
                      setRun({ answers: 0, right: true, combo: 0 })
                      setCameBack(false)
                      goTo(0)
                    }}
                  >
                    Học lại từ đầu
                  </button>
                )}
                <Link to={`/decks/${id}`} viewTransition className="btn min-h-12 flex-1">
                  Về bộ thẻ
                </Link>
              </div>
            </div>
          </>
        )}
        <p
          role="alert"
          className={`pointer-events-none absolute inset-x-4 z-10 text-center text-sm ${mode === 'flip' ? 'bottom-28' : 'bottom-4'}`}
        >
          {message && (
            <span className="inline-block rounded-lg bg-paper px-3 py-1.5 text-red">{message}</span>
          )}
        </p>

        {(dialog === 'add' || dialog === 'edit') && (
          <Dialog
            title={dialog === 'add' ? 'Thêm thẻ' : 'Sửa thẻ'}
            icon={dialog === 'add' ? 'plus' : 'edit'}
            wide
            onClose={() => setDialog(null)}
          >
            {(close) => (
              <CardForm
                deck={deck}
                card={dialog === 'edit' ? card : undefined}
                submitLabel={dialog === 'add' ? 'Thêm thẻ' : 'Lưu'}
                onCancel={close}
                onSubmit={async (text) => {
                  if (dialog === 'add') {
                    const added = await api.createCard(id, crypto.randomUUID(), text)
                    setQueue((old) => [...old, added])
                    setBefore(null)
                    patchCards(id, (cards) => [...cards, added])
                  } else if (card) {
                    const saved = await api.updateCard(card.id, text)
                    const replace = (old: Card[]) => old.map((c) => (c.id === saved.id ? saved : c))
                    setQueue(replace)
                    setBefore(null)
                    patchCards(id, replace)
                  }
                  close()
                }}
              />
            )}
          </Dialog>
        )}
        {dialog === 'delete' && (
          <ConfirmDialog title="Xóa thẻ này?" onClose={() => setDialog(null)} onConfirm={remove}>
            Thẻ này sẽ bị xóa hẳn khỏi bộ thẻ.
          </ConfirmDialog>
        )}
      </main>
    </div>
  )
}
