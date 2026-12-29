import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CardForm } from '../components/CardForm'
import { DeckForm } from '../components/DeckForm'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { api, errorText, type Card, type DeckDetail } from '../lib/api'
import { deckName, formatDate } from '../lib/format'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'

export function DeckPage() {
  const id = useParams().id!
  const navigate = useNavigate()
  const [deck, setDeck] = useState<DeckDetail | null>(null)
  const [error, setError] = useState('')
  const [editingDeck, setEditingDeck] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)

  useEffect(() => {
    api.deck(id).then(setDeck, (e) => setError(errorText(e)))
    return stopSpeaking
  }, [id])

  const setCards = (update: (cards: Card[]) => Card[]) =>
    setDeck((old) => old && { ...old, cards: update(old.cards) })

  async function removeDeck() {
    if (!deck || !confirm(`Xóa "${deckName(deck)}" và ${deck.cards.length} thẻ bên trong?`)) return
    try {
      await api.deleteDeck(id)
      navigate('/')
    } catch (e) {
      setError(errorText(e))
    }
  }

  async function removeCard(card: Card) {
    if (!confirm(`Xóa thẻ "${card.front}"?`)) return
    try {
      await api.deleteCard(card.id)
      setCards((cards) => cards.filter((c) => c.id !== card.id))
    } catch (e) {
      setError(errorText(e))
    }
  }

  const due = deck?.cards.filter((card) => card.is_due).length ?? 0

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <Link to="/" className="btn btn-plain -ml-4 mb-3">
        <Icon name="back" />
        Tất cả bộ thẻ
      </Link>
      {error && <p role="alert" className="mb-4 text-red">{error}</p>}
      {!deck && !error && <p className="text-muted">Đang tải…</p>}
      {deck && (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{deckName(deck)}</h1>
              {deck.title && <p className="text-muted">{formatDate(deck.study_date)}</p>}
            </div>
            <div className="flex">
              <button className="btn btn-plain px-3" aria-label="Sửa bộ thẻ" onClick={() => setEditingDeck(true)}>
                <Icon name="edit" />
              </button>
              <button className="btn btn-plain btn-danger px-3" aria-label="Xóa bộ thẻ" onClick={removeDeck}>
                <Icon name="trash" />
              </button>
            </div>
          </div>

          {deck.cards.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="study" className="btn btn-primary">
                Học {deck.cards.length} thẻ
              </Link>
              {due > 0 && due < deck.cards.length && (
                <Link to="study?due=1" className="btn">
                  Chỉ ôn {due} thẻ đến hạn
                </Link>
              )}
            </div>
          )}

          <section className="sheet my-6 p-5" aria-label="Thêm thẻ">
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
              <li key={card.id} className="sheet flex items-start gap-1 py-2 pl-4 pr-2">
                <div className="grid min-w-0 flex-1 gap-x-4 py-2 [overflow-wrap:anywhere] sm:grid-cols-2">
                  <p lang={deck.front_lang} className="whitespace-pre-wrap font-semibold">{card.front}</p>
                  <p lang={deck.back_lang} className="whitespace-pre-wrap text-muted">{card.back}</p>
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
                <button className="btn btn-plain px-2.5" aria-label={`Sửa thẻ: ${card.front}`} onClick={() => setEditingCard(card)}>
                  <Icon name="edit" />
                </button>
                <button className="btn btn-plain btn-danger px-2.5" aria-label={`Xóa thẻ: ${card.front}`} onClick={() => removeCard(card)}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>

          {editingDeck && (
            <Dialog title="Sửa bộ thẻ" onClose={() => setEditingDeck(false)}>
              <DeckForm
                deck={deck}
                submitLabel="Lưu"
                onCancel={() => setEditingDeck(false)}
                onSubmit={async (fields) => {
                  setDeck(await api.updateDeck(id, fields))
                  setEditingDeck(false)
                }}
              />
            </Dialog>
          )}
          {editingCard && (
            <Dialog title="Sửa thẻ" onClose={() => setEditingCard(null)}>
              <CardForm
                deck={deck}
                card={editingCard}
                submitLabel="Lưu"
                onCancel={() => setEditingCard(null)}
                onSubmit={async (text) => {
                  const saved = await api.updateCard(editingCard.id, text)
                  setCards((cards) => cards.map((c) => (c.id === saved.id ? saved : c)))
                  setEditingCard(null)
                }}
              />
            </Dialog>
          )}
        </>
      )}
    </main>
  )
}
