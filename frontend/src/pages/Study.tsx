import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { CardForm } from '../components/CardForm'
import { Confetti } from '../components/Confetti'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Dialog } from '../components/Dialog'
import { exitTime, FlipCard, type Exit } from '../components/FlipCard'
import { MusicPlayer } from '../components/MusicPlayer'
import { Scenery } from '../components/Scenery'
import { ThemeToggle } from '../components/ThemeToggle'
import { Icon } from '../components/Icon'
import { api, errorText, type Card, type DeckDetail, type Rating } from '../lib/api'
import { accent, accentStyle } from '../lib/accent'
import { deckName } from '../lib/format'
import { RATINGS } from '../lib/ratings'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'

const AUTO_READ_KEY = 'flashcard.autoRead'

export function Study() {
  const id = useParams().id!
  const dueOnly = useSearchParams()[0].has('due')
  const [deck, setDeck] = useState<DeckDetail | null>(null)
  const [queue, setQueue] = useState<Card[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [message, setMessage] = useState('')
  const [dialog, setDialog] = useState<'add' | 'edit' | 'delete' | null>(null)
  const [saving, setSaving] = useState(false)
  const [exit, setExit] = useState<Exit | null>(null)
  const [cameBack, setCameBack] = useState(false)
  const [tally, setTally] = useState<Partial<Record<Rating, number>>>({})
  const leaving = useRef(false)
  const [autoRead, setAutoRead] = useState(() => localStorage.getItem(AUTO_READ_KEY) === '1')

  useEffect(() => {
    api.deck(id).then(
      (loaded) => {
        setDeck(loaded)
        setQueue(dueOnly ? loaded.cards.filter((card) => card.is_due) : loaded.cards)
      },
      (e) => setMessage(errorText(e)),
    )
    return stopSpeaking
  }, [id, dueOnly])

  const card = queue[index] as Card | undefined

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
    if (!deck || !card) return
    const [text, lang] = flipped ? [card.back, deck.back_lang] : [card.front, deck.front_lang]
    setMessage(speak(text, lang) ?? '')
  }, [deck, card, flipped])

  useEffect(() => {
    if (canSpeak && autoRead && !dialog) read()
  }, [autoRead, dialog, read])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (dialog || !card || saving) return
      if (event.key === 'ArrowRight') leave('next')
      if (event.key === 'ArrowLeft' && index > 0) leave('previous')
      if (event.key === ' ' && event.target === document.body) {
        event.preventDefault()
        if (!leaving.current) setFlipped((old) => !old)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, dialog, index, leave, saving])

  async function rate(rating: Rating) {
    if (!card || saving || leaving.current) return
    setSaving(true)
    try {
      await api.review(card.id, rating)
      // A forgotten card comes back at the end of this session.
      if (rating === 'again') setQueue((old) => [...old, card])
      setTally((old) => ({ ...old, [rating]: (old[rating] ?? 0) + 1 }))
      leave(rating)
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!card) return
    await api.deleteCard(card.id)
    const seen = queue.slice(0, index).filter((c) => c.id !== card.id).length
    setQueue(queue.filter((c) => c.id !== card.id))
    setCameBack(false)
    goTo(seen)
  }

  if (!deck) {
    return (
      <main className="mx-auto max-w-xl px-4 py-6">
        {message ? (
          <p role="alert" className="text-red">
            {message}
          </p>
        ) : (
          <p className="text-muted">Đang tải…</p>
        )}
      </main>
    )
  }

  const busy = saving || exit !== null

  return (
    <div style={accentStyle(id)} className="stage overflow-x-clip">
      <Scenery plain />
      <main className="mx-auto flex h-dvh max-w-xl flex-col px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-1.5">
          <Link to={`/decks/${id}`} className="btn btn-stage px-2.5" aria-label="Về bộ thẻ">
            <Icon name="back" />
          </Link>
          <h1 className="mx-1 min-w-0 flex-1 truncate font-display text-lg font-bold">
            {deckName(deck)}
          </h1>
          <button
            className="btn btn-stage px-2.5"
            aria-label="Thêm thẻ"
            disabled={busy}
            onClick={() => setDialog('add')}
          >
            <Icon name="plus" />
          </button>
          {card && (
            <>
              <button
                className="btn btn-stage px-2.5"
                aria-label="Sửa thẻ này"
                disabled={busy}
                onClick={() => setDialog('edit')}
              >
                <Icon name="edit" />
              </button>
              <button
                className="btn btn-stage px-2.5"
                aria-label="Xóa thẻ này"
                disabled={busy}
                onClick={() => setDialog('delete')}
              >
                <Icon name="trash" />
              </button>
            </>
          )}
        </header>

        {card ? (
          <>
            <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-on-fill/20">
              <div
                className="h-full origin-left rounded-full bg-accent-line transition-transform duration-500 ease-settle"
                style={{ transform: `scaleX(${(index + 1) / queue.length})` }}
              />
            </div>
            <div className="my-2 flex min-h-11 items-center justify-between text-sm">
              <span>
                Thẻ {index + 1} / {queue.length}
              </span>
              <div className="ml-auto mr-3 flex gap-1.5">
                <MusicPlayer className="btn-stage" />
                <ThemeToggle className="btn-stage" />
              </div>
              {canSpeak && (
                <label className="flex min-h-11 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-(--accent)"
                    checked={autoRead}
                    onChange={(e) => {
                      setAutoRead(e.target.checked)
                      localStorage.setItem(AUTO_READ_KEY, e.target.checked ? '1' : '0')
                      if (!e.target.checked) stopSpeaking()
                    }}
                  />
                  Tự đọc
                </label>
              )}
            </div>

            <div className="mb-6 max-h-[30rem] min-h-0 flex-1">
              <FlipCard
                key={`${index}-${card.id}`}
                card={card}
                deck={deck}
                flipped={flipped}
                exit={exit}
                remaining={queue.length - index - 1}
                cameBack={cameBack}
                canGoBack={index > 0}
                onFlip={() => setFlipped((old) => !old)}
                onNext={() => leave('next')}
                onPrevious={() => leave('previous')}
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                className="btn btn-stage"
                disabled={index === 0}
                aria-label="Thẻ trước"
                onClick={() => leave('previous')}
              >
                <Icon name="back" />
              </button>
              {canSpeak && (
                <button className="btn btn-stage" onClick={read}>
                  <Icon name="sound" />
                  Nghe
                </button>
              )}
              <button
                className="btn btn-stage"
                aria-label="Thẻ tiếp theo"
                onClick={() => leave('next')}
              >
                <Icon name="next" />
              </button>
            </div>

            {/* The height is fixed so that the card does not jump on a flip. */}
            <div className="mt-3 min-h-14">
              {flipped ? (
                <div
                  className="grid grid-cols-4 gap-2"
                  role="group"
                  aria-label="Bạn nhớ thẻ này thế nào?"
                >
                  {RATINGS.map(({ value, label, color }, i) => (
                    <button
                      key={value}
                      className="btn animate-rise border-b-4 border-paper border-b-accent-line px-2 font-bold text-ink"
                      style={{ ...accent(color), animationDelay: `${i * 45}ms` }}
                      disabled={busy}
                      onClick={() => rate(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="pt-2 text-center text-sm">
                  Chạm để lật, lướt sang trái để qua thẻ mới
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            {queue.length > 0 && <Confetti />}
            <div className="animate-rise m-auto text-center">
              <p className="mb-6 font-display text-5xl font-bold">
                {queue.length > 0 ? 'Đã xem hết thẻ' : 'Không có thẻ nào để học'}
              </p>
              {Object.keys(tally).length > 0 && (
                <ul className="mb-7 flex justify-center gap-3">
                  {RATINGS.filter(({ value }) => tally[value]).map(({ value, label, color }) => (
                    <li
                      key={value}
                      className="sheet min-w-18 px-3 py-3 text-ink"
                      style={accent(color)}
                    >
                      <span className="block font-display text-4xl font-bold">{tally[value]}</span>
                      <span className="text-sm font-medium">{label}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex justify-center gap-2">
                {queue.length > 0 && (
                  <button
                    className="btn btn-white"
                    onClick={() => {
                      setTally({})
                      setCameBack(false)
                      goTo(0)
                    }}
                  >
                    Học lại từ đầu
                  </button>
                )}
                <Link to={`/decks/${id}`} className="btn btn-stage">
                  Về bộ thẻ
                </Link>
              </div>
            </div>
          </>
        )}
        <p role="alert" className="min-h-9 text-center text-sm">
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
                    const added = await api.createCard(id, text)
                    setQueue((old) => [...old, added])
                  } else if (card) {
                    const saved = await api.updateCard(card.id, text)
                    setQueue((old) => old.map((c) => (c.id === saved.id ? saved : c)))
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
