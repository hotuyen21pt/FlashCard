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
import { Skeleton } from '../components/Skeleton'
import { StudyOptions } from '../components/StudyOptions'
import { api, errorText, type Card } from '../lib/api'
import { accentStyle, morphStyle } from '../lib/accent'
import { deckName, formatDate } from '../lib/format'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'
import {
  addCard,
  discardDraft,
  forgetDeck,
  loadDeck,
  patchCards,
  putDeck,
  retryDraft,
  useDeck,
  useDecks,
  useDrafts,
} from '../lib/store'

export function DeckPage() {
  const id = useParams().id!
  const navigate = useNavigate()
  const detail = useDeck(id)
  const summary = useDecks()?.find((d) => d.id === id)
  // The name and the numbers are known from the list before the cards arrive.
  const deck = detail ?? summary
  const drafts = useDrafts().filter((draft) => draft.deckId === id)
  const [error, setError] = useState('')
  const [editingDeck, setEditingDeck] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)
  const [deleting, setDeleting] = useState<Card | 'deck' | null>(null)

  useEffect(() => {
    loadDeck(id).catch((e) => setError(errorText(e)))
    return stopSpeaking
  }, [id])

  const total = deck?.card_count ?? 0
  const due = deck?.due_count ?? 0

  return (
    <main className="mx-auto max-w-3xl px-4 py-5" style={accentStyle(id)}>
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
      {error && (
        <p role="alert" className="mb-4 text-red">
          {error}
        </p>
      )}
      {!deck && !error && <Skeleton className="h-52" />}
      {deck && (
        <>
          <section
            style={morphStyle(id)}
            className="cover morph rounded-3xl p-6 shadow-[0_18px_36px_-16px_rgb(11_16_32/.5)] sm:p-8"
          >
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

            {total > 0 && (
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="study" viewTransition className="btn btn-white">
                  <Icon name="play" />
                  Học {total} thẻ
                </Link>
                <Link to="study?mode=quiz" viewTransition className="btn btn-stage">
                  Trắc nghiệm
                </Link>
                {canSpeak && (
                  <Link to="study?mode=listen" viewTransition className="btn btn-stage">
                    Nghe và gõ
                  </Link>
                )}
                {due > 0 && due < total && (
                  <Link to="study?due=1" viewTransition className="btn btn-stage">
                    Chỉ ôn {due} thẻ đến hạn
                  </Link>
                )}
              </div>
            )}
            {total > 0 && <StudyOptions />}
          </section>

          <section className="my-6" aria-label="Thêm thẻ">
            <CardForm
              key={`${deck.front_lang}${deck.back_lang}`}
              deck={deck}
              submitLabel="Thêm thẻ"
              onSubmit={async (text) => addCard(id, text)}
            />
          </section>

          {!detail && total > 0 && !error && (
            <Skeleton className="h-16" count={Math.min(total, 5)} />
          )}
          <ul className="space-y-2">
            {detail?.cards.map((card) => (
              <li
                key={card.id}
                className="sheet flex items-start gap-1 py-2 pl-5 pr-2 transition-transform hover:-translate-y-0.5"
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
            {drafts.map((draft) => (
              <li
                key={draft.key}
                className="sheet animate-rise flex flex-wrap items-center gap-x-4 py-2 pl-5 pr-2"
              >
                <div className="grid min-w-0 flex-1 gap-x-4 py-2 [overflow-wrap:anywhere] sm:grid-cols-2">
                  <p className="whitespace-pre-wrap font-display text-lg font-bold">
                    {draft.text.front}
                  </p>
                  <p className="whitespace-pre-wrap self-center text-muted">{draft.text.back}</p>
                </div>
                {draft.error ? (
                  <div className="flex w-full flex-wrap items-center justify-end gap-2 pb-1">
                    <p role="alert" className="mr-auto text-sm text-red">
                      {draft.error}
                    </p>
                    <button className="btn btn-plain" onClick={() => discardDraft(draft.key)}>
                      Bỏ thẻ này
                    </button>
                    <button className="btn" onClick={() => retryDraft(draft.key)}>
                      Lưu lại
                    </button>
                  </div>
                ) : (
                  <span className="pr-3 text-sm text-muted">Đang lưu…</span>
                )}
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
                    putDeck(await api.updateDeck(id, fields))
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
                    patchCards(id, (cards) => cards.map((c) => (c.id === saved.id ? saved : c)))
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
                forgetDeck(id)
              }}
            >
              <strong>{deckName(deck)}</strong> và {total} thẻ bên trong sẽ bị xóa hẳn.
            </ConfirmDialog>
          )}
          {deleting && deleting !== 'deck' && (
            <ConfirmDialog
              title="Xóa thẻ này?"
              onClose={() => setDeleting(null)}
              onConfirm={async () => {
                await api.deleteCard(deleting.id)
                patchCards(id, (cards) => cards.filter((c) => c.id !== deleting.id))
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
