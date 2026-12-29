import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { CardForm } from '../components/CardForm'
import { Dialog } from '../components/Dialog'
import { FlipCard } from '../components/FlipCard'
import { Icon } from '../components/Icon'
import { api, errorText, type Card, type DeckDetail, type Rating } from '../lib/api'
import { deckName } from '../lib/format'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'

const RATINGS: [Rating, string, string][] = [
  ['again', 'Quên', 'border-b-[#c23340]'],
  ['hard', 'Khó', 'border-b-[#c98414]'],
  ['good', 'Nhớ', 'border-b-[#2f7d5b]'],
  ['easy', 'Dễ', 'border-b-[#2f6fb3]'],
]
const AUTO_READ_KEY = 'flashcard.autoRead'

export function Study() {
  const id = useParams().id!
  const dueOnly = useSearchParams()[0].has('due')
  const [deck, setDeck] = useState<DeckDetail | null>(null)
  const [queue, setQueue] = useState<Card[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [message, setMessage] = useState('')
  const [dialog, setDialog] = useState<'add' | 'edit' | null>(null)
  const [saving, setSaving] = useState(false)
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
  }, [])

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
      if (dialog || !card) return
      if (event.key === 'ArrowRight') goTo(index + 1)
      if (event.key === 'ArrowLeft' && index > 0) goTo(index - 1)
      if (event.key === ' ' && event.target === document.body) {
        event.preventDefault()
        setFlipped((old) => !old)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, dialog, goTo, index])

  async function rate(rating: Rating) {
    if (!card || saving) return
    setSaving(true)
    try {
      await api.review(card.id, rating)
      // A forgotten card comes back at the end of this session.
      if (rating === 'again') setQueue((old) => [...old, card])
      goTo(index + 1)
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!card || !confirm(`Xóa thẻ "${card.front}"?`)) return
    try {
      await api.deleteCard(card.id)
      const seen = queue.slice(0, index).filter((c) => c.id !== card.id).length
      setQueue(queue.filter((c) => c.id !== card.id))
      goTo(seen)
    } catch (e) {
      setMessage(errorText(e))
    }
  }

  if (!deck) {
    return (
      <main className="mx-auto max-w-xl px-4 py-6">
        {message ? <p role="alert" className="text-red">{message}</p> : <p className="text-muted">Đang tải…</p>}
      </main>
    )
  }

  return (
    <main className="mx-auto flex h-dvh max-w-xl flex-col overflow-x-clip px-4 py-4">
      <header className="flex items-center gap-1">
        <Link to={`/decks/${id}`} className="btn btn-plain -ml-3 px-3" aria-label="Về bộ thẻ">
          <Icon name="back" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-semibold">{deckName(deck)}</h1>
        <button className="btn btn-plain px-2.5" aria-label="Thêm thẻ" onClick={() => setDialog('add')}>
          <Icon name="plus" />
        </button>
        {card && (
          <>
            <button className="btn btn-plain px-2.5" aria-label="Sửa thẻ này" onClick={() => setDialog('edit')}>
              <Icon name="edit" />
            </button>
            <button className="btn btn-plain btn-danger px-2.5" aria-label="Xóa thẻ này" onClick={remove}>
              <Icon name="trash" />
            </button>
          </>
        )}
      </header>

      {card ? (
        <>
          <div className="my-2 flex min-h-11 items-center justify-between text-sm text-muted">
            <span>
              Thẻ {index + 1} / {queue.length}
            </span>
            {canSpeak && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="size-4 accent-ink"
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

          <div className="max-h-[30rem] min-h-0 flex-1">
            <FlipCard
              key={`${index}-${card.id}`}
              card={card}
              deck={deck}
              flipped={flipped}
              canGoBack={index > 0}
              onFlip={() => setFlipped((old) => !old)}
              onNext={() => goTo(index + 1)}
              onPrevious={() => goTo(index - 1)}
            />
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button className="btn" disabled={index === 0} aria-label="Thẻ trước" onClick={() => goTo(index - 1)}>
              <Icon name="back" />
            </button>
            {canSpeak && (
              <button className="btn" onClick={read}>
                <Icon name="sound" />
                Nghe
              </button>
            )}
            <button className="btn" aria-label="Thẻ tiếp theo" onClick={() => goTo(index + 1)}>
              <Icon name="next" />
            </button>
          </div>

          {/* The height is fixed so that the card does not jump on a flip. */}
          <div className="mt-3 min-h-14">
            {flipped ? (
              <div className="grid grid-cols-4 gap-2" role="group" aria-label="Bạn nhớ thẻ này thế nào?">
                {RATINGS.map(([rating, label, color]) => (
                  <button
                    key={rating}
                    className={`btn border-b-4 px-2 ${color}`}
                    disabled={saving}
                    onClick={() => rate(rating)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="pt-2 text-center text-sm text-muted">Chạm để lật, lướt sang trái để qua thẻ mới</p>
            )}
          </div>
        </>
      ) : (
        <div className="m-auto text-center">
          <p className="mb-5 text-2xl font-semibold">
            {queue.length > 0 ? 'Đã xem hết thẻ' : 'Không có thẻ nào để học'}
          </p>
          <div className="flex justify-center gap-2">
            {queue.length > 0 && (
              <button className="btn btn-primary" onClick={() => goTo(0)}>
                Học lại từ đầu
              </button>
            )}
            <Link to={`/decks/${id}`} className="btn">
              Về bộ thẻ
            </Link>
          </div>
        </div>
      )}
      <p role="alert" className="min-h-6 text-center text-sm text-red">{message}</p>

      {dialog && (
        <Dialog title={dialog === 'add' ? 'Thêm thẻ' : 'Sửa thẻ'} onClose={() => setDialog(null)}>
          <CardForm
            deck={deck}
            card={dialog === 'edit' ? card : undefined}
            submitLabel={dialog === 'add' ? 'Thêm thẻ' : 'Lưu'}
            onCancel={() => setDialog(null)}
            onSubmit={async (text) => {
              if (dialog === 'add') {
                const added = await api.createCard(id, text)
                setQueue((old) => [...old, added])
              } else if (card) {
                const saved = await api.updateCard(card.id, text)
                setQueue((old) => old.map((c) => (c.id === saved.id ? saved : c)))
              }
              setDialog(null)
            }}
          />
        </Dialog>
      )}
    </main>
  )
}
