import { useState, type FormEvent } from 'react'
import type { CardText, DeckFields } from '../lib/api'
import { compare, normalize, type Part } from '../lib/diff'
import { feedback } from '../lib/feedback'
import { Icon } from './Icon'
import { QuestionSheet } from './QuestionSheet'

interface Props {
  card: CardText
  deck: DeckFields
  busy: boolean
  onRead(): void
  onDone(correct: boolean): void
}

/** The app reads the word aloud and the user types what they hear. */
export function ListenCard({ card, deck, busy, onRead, onDone }: Props) {
  const [text, setText] = useState('')
  const [checked, setChecked] = useState(false)
  const [hint, setHint] = useState(false)
  const correct = normalize(text) === normalize(card.front)
  const parts = checked && !correct ? compare(text.trim(), card.front) : null

  function submit(event: FormEvent) {
    event.preventDefault()
    if (checked) {
      onDone(correct)
      return
    }
    if (!text.trim()) return
    setChecked(true)
    feedback.answer(correct)
  }

  return (
    <form onSubmit={submit} className="animate-rise space-y-4">
      <QuestionSheet label="Nghe rồi gõ lại">
        {!checked && (
          <>
            <button
              type="button"
              className="btn btn-primary size-16 rounded-full px-0"
              aria-label="Nghe lại"
              onClick={onRead}
            >
              <Icon name="sound" />
            </button>
            {hint ? (
              <p lang={deck.back_lang} className="mt-3 [overflow-wrap:anywhere]">
                {card.back}
              </p>
            ) : (
              <button
                type="button"
                className="btn btn-plain mt-1 text-sm underline"
                onClick={() => setHint(true)}
              >
                Xem nghĩa
              </button>
            )}
          </>
        )}
        {checked && (
          <div aria-live="polite" className="w-full">
            <p className="font-semibold">{correct ? 'Đúng rồi!' : 'Chưa đúng'}</p>
            {parts && (
              <p className="mt-2 text-xl [overflow-wrap:anywhere]">
                <span className="sr-only">Bạn gõ: </span>
                <Marked parts={parts.typed} className="diff-extra" />
              </p>
            )}
            <p
              lang={deck.front_lang}
              className="mt-1 font-display text-3xl font-bold [overflow-wrap:anywhere]"
            >
              <span className="sr-only">Đáp án: </span>
              {parts ? <Marked parts={parts.answer} className="diff-missing" /> : card.front}
            </p>
            <p lang={deck.back_lang} className="mt-2 text-muted [overflow-wrap:anywhere]">
              {card.back}
            </p>
          </div>
        )}
      </QuestionSheet>
      <input
        className="field text-center text-lg"
        aria-label="Gõ từ bạn nghe được"
        placeholder="Gõ từ bạn nghe được"
        lang={deck.front_lang}
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={2000}
        readOnly={checked}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex gap-2.5">
        {checked && !correct && (
          // For other valid spellings, such as hiragana for a word in kanji.
          <button
            type="button"
            className="btn btn-stage"
            disabled={busy}
            onClick={() => onDone(true)}
          >
            Tính là đúng
          </button>
        )}
        <button className="btn btn-white flex-1" disabled={busy || (!checked && !text.trim())}>
          {checked ? 'Tiếp tục' : 'Kiểm tra'}
        </button>
      </div>
    </form>
  )
}

function Marked({ parts, className }: { parts: Part[]; className: string }) {
  return parts.map((part, i) => (
    <span key={i} className={part.same ? 'diff-same' : className}>
      {part.text}
    </span>
  ))
}
