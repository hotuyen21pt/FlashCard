import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DeckForm } from '../components/DeckForm'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { api, errorText, type Deck } from '../lib/api'
import { deckName, formatDate } from '../lib/format'
import { supabase } from '../lib/supabase'

export function Home() {
  const navigate = useNavigate()
  const [decks, setDecks] = useState<Deck[] | null>(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    api.decks().then(setDecks, (e) => setError(errorText(e)))
  }, [])

  const due = decks?.reduce((sum, deck) => sum + deck.due_count, 0) ?? 0

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-xl font-bold">Flashcard</h1>
        <button className="btn btn-plain" onClick={() => supabase.auth.signOut({ scope: 'local' })}>
          Đăng xuất
        </button>
      </header>

      {error && <p role="alert" className="text-red">{error}</p>}
      {!decks && !error && <p className="text-muted">Đang tải…</p>}
      {decks && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-2xl font-semibold">
              {decks.length === 0
                ? 'Chưa có bộ thẻ nào'
                : due > 0
                  ? `Hôm nay có ${due} thẻ cần ôn`
                  : 'Hôm nay đã ôn xong'}
            </p>
            <button className="btn btn-primary" onClick={() => setCreating(true)}>
              <Icon name="plus" />
              Tạo bộ thẻ
            </button>
          </div>
          {decks.length === 0 && (
            <p className="text-muted">Tạo bộ thẻ đầu tiên, chọn ngày rồi thêm từ bạn muốn học.</p>
          )}
          <ul className="space-y-3">
            {decks.map((deck) => (
              <li key={deck.id} className="sheet flex items-center gap-2 pr-3">
                <Link to={`/decks/${deck.id}`} className="min-w-0 flex-1 rounded-xl p-4">
                  <span className="block truncate text-lg font-semibold">{deckName(deck)}</span>
                  <span className="text-sm text-muted">
                    {deck.title && `${formatDate(deck.study_date)}, `}
                    {deck.card_count} thẻ
                  </span>
                </Link>
                {deck.due_count > 0 && (
                  <Link to={`/decks/${deck.id}/study?due=1`} className="btn">
                    Ôn {deck.due_count} thẻ
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {creating && (
        <Dialog title="Tạo bộ thẻ" onClose={() => setCreating(false)}>
          <DeckForm
            submitLabel="Tạo bộ thẻ"
            onCancel={() => setCreating(false)}
            onSubmit={async (fields) => {
              const deck = await api.createDeck(fields)
              navigate(`/decks/${deck.id}`)
            }}
          />
        </Dialog>
      )}
    </main>
  )
}
