import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CardForm } from '../components/CardForm'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DeckForm } from '../components/DeckForm'
import { CoverArt } from '../components/CoverArt'
import { Dialog } from '../components/Dialog'
import { ImportForm } from '../components/ImportForm'
import { Notebook } from '../components/Notebook'
import { MusicPlayer } from '../components/MusicPlayer'
import { Scenery } from '../components/Scenery'
import { ThemeToggle } from '../components/ThemeToggle'
import { Icon, type IconName } from '../components/Icon'
import { SearchField } from '../components/SearchField'
import { Skeleton } from '../components/Skeleton'
import { Sounds } from '../components/WordDetails'
import { StudyOptions } from '../components/StudyOptions'
import { useMedia } from '../lib/media'
import { api, errorText, type Card } from '../lib/api'
import { accentStyle, morphStyle, pictureOf } from '../lib/accent'
import { setPinned } from '../lib/books'
import { deckName, formatDate } from '../lib/format'
import { useProgress } from '../lib/progress'
import { isAbout } from '../lib/dictionary'
import { searchable } from '../lib/diff'
import { canDictate, canSpeak, speak, stopSpeaking } from '../lib/speech'
import {
  addCard,
  addCards,
  discardDraft,
  forgetDeck,
  isProblem,
  knownDeck,
  loadDeck,
  patchCards,
  putDeck,
  retryDraft,
  useDeck,
  useDecks,
  useDrafts,
  useOnline,
} from '../lib/store'

const MODES: [mode: string, icon: IconName, label: string][] = [['quiz', 'quiz', 'Trắc nghiệm']]
if (canSpeak) MODES.push(['listen', 'sound', 'Nghe và gõ'])
if (canSpeak && canDictate) MODES.push(['speak', 'mic', 'Luyện nói'])

/** A shorter list is quicker to look through than to search. */
const SEARCH_FROM = 6

function ImportButton({ onClick }: { onClick(): void }) {
  return (
    <button type="button" className="btn btn-plain mt-3 w-full" onClick={onClick}>
      <Icon name="list" />
      Nhập nhiều thẻ từ danh sách
    </button>
  )
}

export function DeckPage() {
  const id = useParams().id!
  const navigate = useNavigate()
  const detail = useDeck(id)
  const decks = useDecks()
  const summary = decks?.find((d) => d.id === id)
  const { shelf } = useProgress()
  const pinned = shelf?.pinned.includes(id) ?? false
  // The name and the numbers are known from the list before the cards arrive.
  const deck = detail ?? summary
  const drafts = useDrafts().filter((draft) => draft.deckId === id)
  const online = useOnline()
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  // With room to spare the form stays on the page; on phones a button opens it.
  const wide = useMedia('(min-width: 1024px)')
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)
  const [editingDeck, setEditingDeck] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)
  const [deleting, setDeleting] = useState<Card | 'deck' | null>(null)

  // Again when the connection comes back.
  useEffect(() => {
    setError('')
    loadDeck(id).catch((e) => {
      if (isProblem(e, knownDeck(id) !== null)) setError(errorText(e))
    })
    return stopSpeaking
  }, [id, online])

  const fronts = useMemo(() => (detail?.cards ?? []).map((card) => card.front), [detail])
  const total = deck?.card_count ?? 0
  const due = deck?.due_count ?? 0
  const partlyDue = due > 0 && due < total
  const wanted = searchable(query)
  // Newest first, so a card just added shows up beside the form.
  const cards = [...(detail?.cards ?? [])]
    .reverse()
    .filter((card) => searchable(`${card.front}\n${card.back}`).includes(wanted))

  return (
    <main
      className="mx-auto max-w-3xl px-3 pb-28 pt-5 sm:px-4 lg:max-w-6xl lg:pb-10"
      style={accentStyle(deck ?? { id })}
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
        <>
          <Notebook
            style={morphStyle(id)}
            className="morph mt-11"
            rightLabel="Các thẻ trong bộ"
            left={
              <div className="lg:sticky lg:top-0">
                <div className="cover notebook-cover flex min-h-48 items-start justify-between gap-3 p-5 pt-7 sm:min-h-56 sm:p-8">
                  <CoverArt picture={pictureOf(deck)} />
                  <div className="min-w-0">
                    {deck.title && <p className="mb-1 text-sm">{formatDate(deck.study_date)}</p>}
                    <h1
                      className={`title w-fit leading-tight [overflow-wrap:anywhere] ${deckName(deck).length > 20 ? 'text-3xl' : 'text-4xl sm:text-5xl'}`}
                    >
                      {deckName(deck)}
                    </h1>
                  </div>
                  <div className="flex sm:gap-2">
                    <button
                      className="btn btn-plain px-3"
                      aria-label="Ghim lên đầu kệ"
                      title="Ghim lên đầu kệ"
                      aria-pressed={pinned}
                      onClick={() => setPinned(decks ?? [], shelf, id, !pinned)}
                    >
                      <Icon name="pin" />
                    </button>
                    <button
                      className="btn btn-plain px-3"
                      aria-label="Sửa bộ thẻ"
                      onClick={() => setEditingDeck(true)}
                    >
                      <Icon name="edit" />
                    </button>
                    <button
                      className="btn btn-plain px-3"
                      aria-label="Xóa bộ thẻ"
                      onClick={() => setDeleting('deck')}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>

                {total > 0 && (
                  <div className="px-5 pt-5 sm:px-8">
                    {/* The one thing that is most useful now is the button; the rest is a list. */}
                    <Link
                      to={partlyDue ? 'study?due=1' : 'study'}
                      viewTransition
                      className="btn btn-go min-h-14 w-full text-lg"
                    >
                      <Icon name="play" />
                      <span className="text-left leading-tight">
                        {partlyDue ? `Ôn ${due} thẻ đến hạn` : `Học ${total} thẻ`}
                        <span className="block text-sm font-medium">Thẻ 2 mặt, chạm để lật</span>
                      </span>
                    </Link>
                    <ul className="contents-list mt-3">
                      {partlyDue && (
                        <ContentsLine to="study" icon="cards" label={`Học ${total} thẻ`} />
                      )}
                      {MODES.map(([mode, icon, label]) => (
                        <ContentsLine
                          key={mode}
                          to={`study?mode=${mode}`}
                          icon={icon}
                          label={label}
                        />
                      ))}
                    </ul>
                    <StudyOptions />
                  </div>
                )}
                {wide && (
                  <section aria-label="Thêm thẻ" className="p-5 sm:p-8">
                    <CardForm
                      key={`${deck.front_lang}${deck.back_lang}`}
                      deck={deck}
                      submitLabel="Thêm thẻ"
                      onSubmit={async (text) => addCard(id, text)}
                    />
                    <ImportButton onClick={() => setImporting(true)} />
                  </section>
                )}
              </div>
            }
            right={
              <>
                {detail && total === 0 && drafts.length === 0 && (
                  <div className="p-8 pt-14 text-center">
                    <p className="title mx-auto w-fit text-xl">Bộ thẻ này chưa có thẻ nào</p>
                    <p className="mt-1 text-muted">Viết một từ và nghĩa của nó để bắt đầu.</p>
                  </div>
                )}
                {!detail && total > 0 && !error && (
                  <Skeleton className="h-16" count={Math.min(total, 5)} />
                )}
                {total >= SEARCH_FROM && (
                  <div className="px-2 pt-6 sm:px-4 lg:pt-5">
                    <SearchField
                      label="Tìm thẻ trong bộ này"
                      placeholder={`Tìm trong ${total} thẻ`}
                      value={query}
                      onChange={setQuery}
                      className="rounded-none border-0 border-b bg-transparent"
                    />
                    {wanted && detail && (
                      <p role="status" className="mt-2 text-sm font-medium">
                        {cards.length > 0
                          ? `Tìm thấy ${cards.length} thẻ`
                          : 'Không có thẻ nào khớp'}
                      </p>
                    )}
                  </div>
                )}
                <ul className="word-list">
                  {[...drafts].reverse().map((draft) => (
                    <li key={draft.id} className="word animate-rise flex-wrap">
                      <div className="grid min-w-0 flex-1 gap-x-4 py-2 [overflow-wrap:anywhere] sm:grid-cols-2">
                        <p className="whitespace-pre-wrap font-display text-lg font-bold">
                          {draft.text.front}
                        </p>
                        <p className="whitespace-pre-wrap self-center text-muted">
                          {draft.text.back}
                        </p>
                      </div>
                      {draft.error ? (
                        <div className="flex w-full flex-wrap items-center justify-end gap-2 pb-1">
                          <p role="alert" className="mr-auto text-sm text-red">
                            {draft.error}
                          </p>
                          <button className="btn btn-plain" onClick={() => discardDraft(draft)}>
                            Bỏ thẻ này
                          </button>
                          <button className="btn" onClick={() => retryDraft(draft.id)}>
                            Lưu lại
                          </button>
                        </div>
                      ) : (
                        <span className="pr-3 text-sm text-muted">
                          {online ? 'Đang lưu…' : 'Chờ có mạng'}
                        </span>
                      )}
                    </li>
                  ))}
                  {cards.map((card) => (
                    <li key={card.id} className="word">
                      {canSpeak && (
                        <button
                          className="btn btn-plain px-2.5"
                          aria-label={`Nghe: ${card.front}`}
                          onClick={() => setError(speak(card.front, deck.front_lang) ?? '')}
                        >
                          <Icon name="sound" />
                        </button>
                      )}
                      <div className="grid min-w-0 flex-1 gap-x-4 py-2 [overflow-wrap:anywhere] sm:grid-cols-2">
                        <p
                          lang={deck.front_lang}
                          className="whitespace-pre-wrap font-display text-lg font-bold"
                        >
                          {card.front}
                          {isAbout(card.entry, card.front) && (
                            <Sounds
                              entry={card.entry}
                              className="font-sans text-sm font-normal text-muted"
                            />
                          )}
                        </p>
                        <p
                          lang={deck.back_lang}
                          className="whitespace-pre-wrap self-center text-muted"
                        >
                          {card.back}
                        </p>
                      </div>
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
              </>
            }
          />

          {!wide && (
            <button
              className="btn btn-primary fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-20 min-h-14 rounded-xl px-6 text-lg shadow-[0_10px_24px_-6px_rgb(11_16_32/.5)]"
              onClick={() => setAdding(true)}
            >
              <Icon name="plus" />
              Thêm thẻ
            </button>
          )}
          {adding && (
            <Dialog title="Thêm thẻ" icon="plus" wide onClose={() => setAdding(false)}>
              {(close) => (
                <>
                  <CardForm
                    deck={deck}
                    submitLabel="Thêm thẻ"
                    onCancel={close}
                    onSubmit={async (text) => addCard(id, text)}
                  />
                  <ImportButton
                    onClick={() => {
                      setAdding(false)
                      setImporting(true)
                    }}
                  />
                </>
              )}
            </Dialog>
          )}

          {importing && (
            <Dialog title="Nhập nhiều thẻ" icon="list" wide onClose={() => setImporting(false)}>
              {(close) => (
                <ImportForm
                  known={fronts}
                  onCancel={close}
                  onSubmit={(texts) => {
                    addCards(id, texts)
                    close()
                  }}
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
        </>
      )}
    </main>
  )
}

/** One way to study, as a line in the table of contents. */
function ContentsLine({ to, icon, label }: { to: string; icon: IconName; label: string }) {
  return (
    <li>
      <Link to={to} viewTransition className="contents-line">
        <Icon name={icon} />
        {label}
        <span aria-hidden="true" className="contents-dots" />
        <Icon name="next" />
      </Link>
    </li>
  )
}
