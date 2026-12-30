import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { errorText, type CardText, type DeckFields } from '../lib/api'
import { canDictate, canSpeak, dictate, speak, stopSpeaking } from '../lib/speech'
import { canTranslate, translate } from '../lib/translate'
import { Icon } from './Icon'

interface Props {
  deck: DeckFields
  card?: CardText
  submitLabel: string
  onSubmit(card: CardText): Promise<void>
  onCancel?(): void
}

/** Clears itself after saving, so several cards can be typed in a row. */
export function CardForm({ deck, card, submitLabel, onSubmit, onCancel }: Props) {
  const [front, setFront] = useState(card?.front ?? '')
  const [back, setBack] = useState(card?.back ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [translating, setTranslating] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const latest = useRef({ front, back })
  useEffect(() => {
    latest.current = { front, back }
  })

  // Fills the empty side, so it never replaces something the user wrote.
  const toBack = front.trim() !== ''
  const oneSideEmpty = toBack !== (back.trim() !== '')

  async function fillOtherSide() {
    const [from, to] = toBack ? (['front', 'back'] as const) : (['back', 'front'] as const)
    const text = latest.current[from].trim()
    setTranslating(true)
    setError('')
    try {
      const result = await translate(text, deck[`${from}_lang`], deck[`${to}_lang`])
      // The user may have typed or saved the card in the meantime.
      if (latest.current[from].trim() === text && !latest.current[to].trim()) {
        ;(to === 'back' ? setBack : setFront)(result)
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setTranslating(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!front.trim() || !back.trim()) {
      setError('Hãy viết cả hai mặt của thẻ.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSubmit({ front: front.trim(), back: back.trim() })
      if (!card) {
        setFront('')
        setBack('')
        form.current?.querySelector('textarea')?.focus()
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form ref={form} onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Side
          label="Mặt trước"
          lang={deck.front_lang}
          value={front}
          onChange={setFront}
          onError={setError}
        />
        <Side
          label="Mặt sau"
          lang={deck.back_lang}
          value={back}
          onChange={setBack}
          onError={setError}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {canTranslate(deck.front_lang, deck.back_lang) && (
          <button
            type="button"
            className="btn mr-auto"
            title="Điền mặt còn trống bằng bản dịch của MyMemory"
            disabled={!oneSideEmpty || translating}
            onClick={fillOtherSide}
          >
            <Icon name="translate" />
            {translating ? 'Đang dịch…' : 'Dịch'}
          </button>
        )}
        {onCancel && (
          <button type="button" className="btn btn-plain" onClick={onCancel}>
            Hủy
          </button>
        )}
        <button className="btn btn-primary" disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

interface SideProps {
  label: string
  lang: string
  value: string
  onChange(update: (text: string) => string): void
  onError(message: string): void
}

function Side({ label, lang, value, onChange, onError }: SideProps) {
  const recognition = useRef<ReturnType<typeof dictate> | null>(null)
  const id = useId()
  const [listening, setListening] = useState(false)

  useEffect(() => () => recognition.current?.abort(), [])

  function toggleDictation() {
    if (recognition.current) {
      recognition.current.stop()
      return
    }
    stopSpeaking()
    onError('')
    recognition.current = dictate(lang, {
      onText: (text) => onChange((old) => (old.trim() ? `${old.trimEnd()} ${text}` : text)),
      onError,
      onEnd: () => {
        recognition.current = null
        setListening(false)
      },
    })
    setListening(true)
  }

  // Enter saves; Shift+Enter starts a new line. isComposing keeps Enter
  // working inside Vietnamese, Japanese and Chinese input methods.
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  return (
    <div className="side">
      <div className="flex min-h-12 items-center justify-between border-b-2 border-accent bg-accent-soft pl-4 pr-1">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
        </label>
        <span className="flex items-center gap-1 text-sm">
          {listening && <span className="text-red">Đang nghe</span>}
          {canSpeak && (
            <button
              type="button"
              className="btn btn-plain min-h-10 rounded-full px-2.5"
              aria-label={`Nghe thử: ${label}`}
              title="Nghe thử"
              disabled={!value.trim() || listening}
              onClick={() => onError(speak(value, lang) ?? '')}
            >
              <Icon name="sound" />
            </button>
          )}
          {canDictate && (
            <button
              type="button"
              className={`btn btn-plain min-h-10 rounded-full px-2.5 ${listening ? 'animate-ripple bg-red-fill text-white' : 'text-ink'}`}
              aria-pressed={listening}
              aria-label={`${listening ? 'Dừng nghe' : 'Nhập bằng giọng nói'}: ${label}`}
              title={listening ? 'Dừng nghe' : 'Nhập bằng giọng nói'}
              onClick={toggleDictation}
            >
              <Icon name="mic" />
            </button>
          )}
        </span>
      </div>
      <textarea
        id={id}
        rows={4}
        maxLength={2000}
        lang={lang}
        value={value}
        onChange={(e) => {
          const text = e.target.value
          onChange(() => text)
        }}
        onKeyDown={onKeyDown}
      />
    </div>
  )
}
