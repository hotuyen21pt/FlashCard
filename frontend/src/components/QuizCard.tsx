import { useEffect, useRef, useState } from 'react'
import type { CardText, DeckFields } from '../lib/api'
import { feedback } from '../lib/feedback'
import { normalize } from '../lib/diff'
import { shuffle } from '../lib/shuffle'
import { QuestionSheet } from './QuestionSheet'

const CHOICES = 4
const NEXT_MS = 900

/** The right answer and up to three different answers from other cards. */
export function makeChoices(answer: string, others: string[]): string[] {
  const seen = new Set([normalize(answer)])
  const wrong = shuffle(others).filter((text) => {
    const key = normalize(text)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return shuffle([answer, ...wrong.slice(0, CHOICES - 1)])
}

interface Props {
  card: CardText
  deck: DeckFields
  others: string[]
  /** False while a popup is open, so that number keys go to the popup. */
  active: boolean
  busy: boolean
  onDone(correct: boolean): void
}

export function QuizCard({ card, deck, others, active, busy, onDone }: Props) {
  const [choices] = useState(() => makeChoices(card.back, others))
  const [picked, setPicked] = useState<string | null>(null)
  const correct = picked === card.back
  const timer = useRef(0)

  function pick(choice: string) {
    if (picked !== null) return
    setPicked(choice)
    feedback.answer(choice === card.back)
  }

  function next() {
    clearTimeout(timer.current)
    onDone(correct)
  }

  // A right answer moves on by itself, but not under an open popup.
  useEffect(() => {
    if (!correct || !active) return
    timer.current = window.setTimeout(next, NEXT_MS)
    return () => clearTimeout(timer.current)
    // Only these two start the wait, so a failed save does not retry forever.
  }, [correct, active])

  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const choice = choices[Number(event.key) - 1]
      if (choice !== undefined) pick(choice)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (choices.length < 2) {
    return (
      <QuestionSheet label="Trắc nghiệm">
        <p>Bộ thẻ cần ít nhất 2 thẻ có đáp án khác nhau để chơi trắc nghiệm.</p>
      </QuestionSheet>
    )
  }

  return (
    <div className="animate-rise space-y-4">
      <QuestionSheet label="Chọn đáp án đúng">
        <p
          lang={deck.front_lang}
          className="whitespace-pre-wrap font-display text-4xl font-bold leading-tight [overflow-wrap:anywhere]"
        >
          {card.front}
        </p>
      </QuestionSheet>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {choices.map((choice, i) => {
          const state =
            picked === null
              ? ''
              : choice === card.back
                ? 'right'
                : choice === picked
                  ? 'wrong'
                  : 'other'
          return (
            <button
              key={choice}
              type="button"
              data-state={state}
              className="choice"
              disabled={picked !== null}
              onClick={() => pick(choice)}
            >
              <span aria-hidden="true" className="choice-number">
                {state === 'right' ? '✓' : state === 'wrong' ? '✕' : i + 1}
              </span>
              <span lang={deck.back_lang} className="line-clamp-3 [overflow-wrap:anywhere]">
                {choice}
              </span>
            </button>
          )
        })}
      </div>
      <div className="min-h-12 text-center" aria-live="polite">
        {picked !== null && (
          <button
            type="button"
            autoFocus
            className="btn btn-white w-full"
            disabled={busy}
            onClick={next}
          >
            {correct ? 'Đúng rồi! Tiếp tục' : 'Chưa đúng, học thẻ tiếp theo'}
          </button>
        )}
      </div>
    </div>
  )
}
