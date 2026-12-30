import { useEffect, useRef, useState } from 'react'
import type { CardText, DeckFields } from '../lib/api'
import { compareSentence } from '../lib/diff'
import { feedback } from '../lib/feedback'
import { dictate, stopSpeaking } from '../lib/speech'
import { Icon } from './Icon'
import { Marked } from './Marked'
import { QuestionSheet } from './QuestionSheet'
import { SoundIcon, Wave } from './Wave'

interface Props {
  card: CardText
  deck: DeckFields
  onRead(): void
  onDone(correct: boolean): void
}

/** The app reads the card aloud, the user says it, and the browser writes down what it heard. */
export function SpeakCard({ card, deck, onRead, onDone }: Props) {
  const lang = deck.front_lang
  const recognition = useRef<ReturnType<typeof dictate> | null>(null)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState(false)
  const [message, setMessage] = useState('')
  const [result, setResult] = useState<ReturnType<typeof compareSentence> | null>(null)

  useEffect(() => () => recognition.current?.abort(), [])

  function toggle() {
    if (recognition.current) {
      recognition.current.stop()
      return
    }
    stopSpeaking() // Or the microphone hears the app.
    setMessage('')
    setResult(null)
    recognition.current = dictate(lang, {
      onText(_, guesses) {
        // Words that sound the same are spelled differently, so any guess may be the right one.
        const [best] = guesses
          .map((guess) => compareSentence(guess, card.front, lang))
          .sort((a, b) => Number(b.correct) - Number(a.correct) || b.right - a.right)
        setResult(best)
        feedback.answer(best.correct)
      },
      onError: setMessage,
      onVoice: setHeard,
      onEnd() {
        setHeard(false)
        recognition.current = null
        setListening(false)
      },
    })
    setListening(true)
  }

  return (
    <div className="animate-rise space-y-4">
      <QuestionSheet label="Nghe mẫu rồi nói lại">
        <p
          lang={lang}
          className="whitespace-pre-wrap font-display text-4xl font-bold leading-tight [overflow-wrap:anywhere]"
        >
          {card.front}
        </p>
        <p lang={deck.back_lang} className="mt-2 text-muted [overflow-wrap:anywhere]">
          {card.back}
        </p>
        <button type="button" className="btn btn-plain mt-2" disabled={listening} onClick={onRead}>
          <SoundIcon />
          Nghe mẫu
        </button>
      </QuestionSheet>

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          autoFocus
          className={`btn size-20 rounded-full px-0 ${listening ? 'animate-ripple bg-red-fill text-white' : 'btn-white'}`}
          aria-pressed={listening}
          aria-label={listening ? 'Dừng nghe' : result ? 'Nói lại' : 'Bấm để nói'}
          onClick={toggle}
        >
          {listening ? (
            <Wave big quiet={!heard} />
          ) : (
            <span className="scale-150">
              <Icon name="mic" />
            </span>
          )}
        </button>
        <span aria-hidden="true" className="text-sm font-medium">
          {listening
            ? heard
              ? 'Đang nghe bạn nói'
              : 'Bạn nói đi'
            : result
              ? 'Nói lại'
              : 'Bấm để nói'}
        </span>
      </div>

      {message && (
        <p role="alert" className="rounded-xl bg-paper px-4 py-3 text-center text-sm text-red">
          {message}
        </p>
      )}
      {result && (
        <div
          aria-live="polite"
          className="animate-rise rounded-2xl bg-paper p-4 text-center text-ink"
        >
          <p className="font-semibold">{result.correct ? 'Đúng rồi!' : 'Máy nghe được'}</p>
          <p lang={lang} className="mt-1 text-xl [overflow-wrap:anywhere]">
            <Marked parts={result.typed} className="diff-extra" />
          </p>
        </div>
      )}
      {(result || message) && (
        <div className="flex gap-2.5">
          {!result?.correct && (
            // The browser can mishear, or write a Japanese word in other characters.
            <button type="button" className="btn btn-stage min-h-12" onClick={() => onDone(true)}>
              Tính là đúng
            </button>
          )}
          {result && (
            <button
              type="button"
              className="btn btn-white min-h-12 flex-1"
              disabled={listening}
              onClick={() => onDone(result.correct)}
            >
              {result.correct ? 'Tiếp tục' : 'Học thẻ tiếp theo'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
