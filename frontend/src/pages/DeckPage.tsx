import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CardForm } from '../components/CardForm'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DeckForm } from '../components/DeckForm'
import { Dialog } from '../components/Dialog'
import { MusicPlayer } from '../components/MusicPlayer'
import { Scenery } from '../components/Scenery'
import { ThemeToggle } from '../components/ThemeToggle'
import { Icon } from '../components/Icon'
import { StudyOptions } from '../components/StudyOptions'
import { api, errorText, type Card, type DeckDetail } from '../lib/api'
import { accentStyle } from '../lib/accent'
import { deckName, formatDate } from '../lib/format'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'

export function DeckPage() {
  const id = useParams().id!
  const navigate = useNavigate()
  const [deck, setDeck] = useState<DeckDetail | null>(null)
  const [error, setError] = useState('')
  const [editingDeck, setEditingDeck] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)
  const [deleting, setDeleting] = useState<Card | 'deck' | null>(null)

  useEffect(() => {
    api.deck(id).then(setDeck, (e) => setError(errorText(e)))
    return stopSpeaking
  }, [id])

  const setCards = (update: (cards: Card[]) => Card[]) =>
    setDeck((old) => old && { ...old, cards: update(old.cards) })

  const due = deck?.cards.filter((card) => card.is_due).length ?? 0

  return (
    <main className="mx-auto max-w-3xl px-4 py-5" style={accentStyle(id)}>
      <Scenery />
      <div className="mb-3 flex items-center justify-between">
        <Link to="/" className="btn btn-plain -ml-4">
          <Icon name="back" />
          Tất cả bộ thẻ
        </Link>
        <div className="flex">
          <MusicPlayer />
          <ThemeToggle />
        </div>
      </div>
      {error && (
        <p role="alert" className="mb-4 text-red">
          {error}
        </p>
      )}
      {!deck && !error && <p className="text-muted">Đang tải…</p>}
      {deck && (
        <>
          <section className="cover animate-rise rounded-3xl p-6 shadow-[0_18px_36px_-16px_rgb(11_16_32/.5)] sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {deck.title && <p className="mb-1 text-sm">{formatDate(deck.study_date)}</p>}
                <h1 className="font-display text-4xl font-bold leading-tight [overflow-wrap:anywhere]">
                  {deckName(deck)}
                </h1>
              </div>
              <div className="flex gap-2">
                <button
                  className="btn btn-stage px-3"
                  aria-label="Sửa bộ thẻ"
                  onClick={() => setEditingDeck(true)}
                >
                  <Icon name="edit" />
                </button>
                <button
                  className="btn btn-stage px-3"
                  aria-label="Xóa bộ thẻ"
                  onClick={() => setDeleting('deck')}
                >
                  <Icon name="trash" />
                </button>
              </div>
            </div>

            {deck.cards.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="study" className="btn btn-white">
                  <Icon name="play" />
                  Học {deck.cards.length} thẻ
                </Link>
                <Link to="study?mode=quiz" className="btn btn-stage">
                  Trắc nghiệm
                </Link>
                {canSpeak && (
                  <Link to="study?mode=listen" className="btn btn-stage">
                    Nghe và gõ
                  </Link>
                )}
                {due > 0 && due < deck.cards.length && (
                  <Link to="study?due=1" className="btn btn-stage">
                    Chỉ ôn {due} thẻ đến hạn
                  </Link>
                )}
              </div>
            )}
            {deck.cards.length > 0 && <StudyOptions />}
          </section>

          <section className="animate-rise my-6" aria-label="Thêm thẻ">
            <CardForm
              key={`${deck.front_lang}${deck.back_lang}`}
              deck={deck}
              submitLabel="Thêm thẻ"
              onSubmit={async (text) => {
                const card = await api.createCard(id, text)
                setCards((cards) => [...cards, card])
              }}
            />
          </section>

          <ul className="space-y-2">
            {deck.cards.map((card) => (
              <li
                key={card.id}
                className="sheet animate-rise flex items-start gap-1 py-2 pl-5 pr-2 transition-transform hover:-translate-y-0.5"
              >
                <div className="grid min-w-0 flex-1 gap-x-4 py-2 [overflow-wrap:anywhere] sm:grid-cols-2">
                  <p
                    lang={deck.front_lang}
                    className="whitespace-pre-wrap font-display text-lg font-bold"
                  >
                    {card.front}
                  </p>
                  <p lang={deck.back_lang} className="whitespace-pre-wrap self-center text-muted">
                    {card.back}
                  </p>
                </div>
                {canSpeak && (
                  <button
                    className="btn btn-plain px-2.5"
                    aria-label={`Nghe: ${card.front}`}
                    onClick={() => setError(speak(card.front, deck.front_lang) ?? '')}
                  >
                    <Icon name="sound" />
                  </button>
                )}
                <button
                  className="btn btn-plain px-2.5"
                  aria-label={`Sửa thẻ: ${card.front}`}
                  onClick={() => setEditingCard(card)}
                >
                  <Icon name="edit" />
                </button>
                <button
                  className="btn btn-plain btn-danger px-2.5"
                  aria-label={`Xóa thẻ: ${card.front}`}
                  onClick={() => setDeleting(card)}
                >
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>

          {editingDeck && (
            <Dialog title="Sửa bộ thẻ" icon="edit" onClose={() => setEditingDeck(false)}>
              {(close) => (
                <DeckForm
                  deck={deck}
                  submitLabel="Lưu"
                  onCancel={close}
                  onSubmit={async (fields) => {
                    setDeck(await api.updateDeck(id, fields))
                    close()
                  }}
                />
              )}
            </Dialog>
          )}
          {editingCard && (
            <Dialog title="Sửa thẻ" icon="edit" wide onClose={() => setEditingCard(null)}>
              {(close) => (
                <CardForm
                  deck={deck}
                  card={editingCard}
                  submitLabel="Lưu"
                  onCancel={close}
                  onSubmit={async (text) => {
                    const saved = await api.updateCard(editingCard.id, text)
                    setCards((cards) => cards.map((c) => (c.id === saved.id ? saved : c)))
                    close()
                  }}
                />
              )}
            </Dialog>
          )}
          {deleting === 'deck' && (
            <ConfirmDialog
              title="Xóa bộ thẻ này?"
              onClose={() => setDeleting(null)}
              onConfirm={async () => {
                await api.deleteDeck(id)
                navigate('/')
              }}
            >
              <strong>{deckName(deck)}</strong> và {deck.cards.length} thẻ bên trong sẽ bị xóa hẳn.
            </ConfirmDialog>
          )}
          {deleting && deleting !== 'deck' && (
            <ConfirmDialog
              title="Xóa thẻ này?"
              onClose={() => setDeleting(null)}
              onConfirm={async () => {
                await api.deleteCard(deleting.id)
                setCards((cards) => cards.filter((c) => c.id !== deleting.id))
              }}
            >
              Thẻ <strong>{deleting.front}</strong> sẽ bị xóa hẳn.
            </ConfirmDialog>
          )}
        </>
      )}
    </main>
  )
}
