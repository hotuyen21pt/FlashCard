import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CardForm } from '../components/CardForm'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DeckForm } from '../components/DeckForm'
import { CoverArt } from '../components/CoverArt'
import { Dialog } from '../components/Dialog'
import { MusicPlayer } from '../components/MusicPlayer'
import { Scenery } from '../components/Scenery'
import { ThemeToggle } from '../components/ThemeToggle'
import { Icon } from '../components/Icon'
import { Skeleton } from '../components/Skeleton'
import { StudyOptions } from '../components/StudyOptions'
import { useMedia } from '../lib/media'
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
  // With room to spare the form stays on the page; on phones a button opens it.
  const wide = useMedia('(min-width: 1024px)')
  const [adding, setAdding] = useState(false)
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
    <main
      className="mx-auto max-w-3xl px-4 pb-28 pt-5 lg:max-w-6xl lg:pb-10"
      style={accentStyle(id)}
    >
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
        <div className="items-start gap-8 lg:grid lg:grid-cols-[26rem_1fr]">
          <div className="space-y-5 lg:sticky lg:top-5">
            <section
              style={morphStyle(id)}
              className="cover morph relative rounded-3xl p-5 shadow-[0_18px_36px_-16px_rgb(11_16_32/.5)] sm:p-6"
            >
              <CoverArt deckId={id} />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {deck.title && <p className="mb-1 text-sm">{formatDate(deck.study_date)}</p>}
                  <h1 className="title w-fit text-3xl leading-tight sm:text-4xl [overflow-wrap:anywhere]">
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
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <Link
                    to="study"
                    viewTransition
                    className="btn btn-white col-span-2 min-h-13 text-lg"
                  >
                    <Icon name="play" />
                    Học {total} thẻ
                  </Link>
                  {due > 0 && due < total && (
                    <Link
                      to="study?due=1"
                      viewTransition
                      className="btn btn-stage col-span-2 min-h-12"
                    >
                      Chỉ ôn {due} thẻ đến hạn
                    </Link>
                  )}
                  <Link to="study?mode=quiz" viewTransition className="btn btn-stage min-h-12 px-2">
                    <Icon name="quiz" />
                    Trắc nghiệm
                  </Link>
                  {canSpeak && (
                    <Link
                      to="study?mode=listen"
                      viewTransition
                      className="btn btn-stage min-h-12 px-2"
                    >
                      <Icon name="sound" />
                      Nghe và gõ
                    </Link>
                  )}
                </div>
              )}
              {total > 0 && <StudyOptions />}
            </section>

            {wide && (
              <section aria-label="Thêm thẻ">
                <CardForm
                  key={`${deck.front_lang}${deck.back_lang}`}
                  deck={deck}
                  submitLabel="Thêm thẻ"
                  onSubmit={async (text) => addCard(id, text)}
                />
              </section>
            )}
          </div>

          <section aria-label="Các thẻ trong bộ" className="mt-6 min-w-0 lg:mt-0">
            {detail && total === 0 && drafts.length === 0 && (
              <div className="rounded-2xl bg-paper p-8 text-center shadow-lg">
                <p className="title mx-auto w-fit text-xl">Bộ thẻ này chưa có thẻ nào</p>
                <p className="mt-1 text-muted">Viết một từ và nghĩa của nó để bắt đầu.</p>
              </div>
            )}
            {!detail && total > 0 && !error && (
              <Skeleton className="h-16" count={Math.min(total, 5)} />
            )}
            <ul className="space-y-2">
              {/* Newest first, so a card just added shows up beside the form. */}
              {[...drafts].reverse().map((draft) => (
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
              {[...(detail?.cards ?? [])].reverse().map((card) => (
                <li
                  key={card.id}
                  className="sheet flex items-center py-1.5 pl-4 pr-1.5 transition-shadow hover:shadow-[0_2px_4px_rgb(31_42_68/.14),0_10px_24px_rgb(31_42_68/.16)] sm:pl-5"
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
                    className="btn btn-plain btn-danger px-2.5 max-sm:hidden"
                    aria-label={`Xóa thẻ: ${card.front}`}
                    onClick={() => setDeleting(card)}
                  >
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {!wide && (
            <button
              className="btn btn-primary fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-20 min-h-14 rounded-full px-6 text-lg shadow-[0_10px_24px_-6px_rgb(11_16_32/.5)]"
              onClick={() => setAdding(true)}
            >
              <Icon name="plus" />
              Thêm thẻ
            </button>
          )}
          {adding && (
            <Dialog title="Thêm thẻ" icon="plus" wide onClose={() => setAdding(false)}>
              {(close) => (
                <CardForm
                  deck={deck}
                  submitLabel="Thêm thẻ"
                  onCancel={close}
                  onSubmit={async (text) => addCard(id, text)}
                />
              )}
            </Dialog>
          )}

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
                  onDelete={() => {
                    setEditingCard(null)
                    setDeleting(editingCard)
                  }}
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
        </div>
      )}
    </main>
  )
}
