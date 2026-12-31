import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { errorText, type CardText, type DeckFields } from '../lib/api'
import { canLookUp, entryFor, lookUp, lookUpBase, type Found, type Sense } from '../lib/dictionary'
import { canDictate, canSpeak, dictate, speak, stopSpeaking } from '../lib/speech'
import {
  canTranslate,
  readLanguages,
  saveLanguages,
  translate,
  type Languages,
} from '../lib/translate'
import { Icon } from './Icon'
import { LanguageSelect } from './LanguageSelect'
import { WordPicker } from './WordDetails'

type SideName = keyof Languages

interface Props {
  deck: DeckFields & { id: string }
  card?: CardText
  submitLabel: string
  onSubmit(card: CardText): Promise<void>
  onCancel?(): void
  onDelete?(): void
}

/** Clears itself after saving, so several cards can be typed in a row. */
export function CardForm({ deck, card, submitLabel, onSubmit, onCancel, onDelete }: Props) {
  const [front, setFront] = useState(card?.front ?? '')
  const [back, setBack] = useState(card?.back ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState(0)
  const [translating, setTranslating] = useState(false)
  const [generated, setGenerated] = useState<{ side: SideName; text: string } | null>(null)
  const [languages, setLanguages] = useState(() => readLanguages(deck))
  useEffect(
    () => setLanguages(readLanguages(deck)),
    [deck.id, deck.front_lang, deck.back_lang], // The deck can be edited while this form is open.
  )
  const [found, setFound] = useState<Found | null>(
    card?.entry ? { entry: card.entry, base: null } : null,
  )
  const [lookingUp, setLookingUp] = useState(false)
  // Hidden while the word is different, and back when the user undoes that.
  const entry = entryFor(found?.entry, { front, back })
  const form = useRef<HTMLFormElement>(null)
  const latest = useRef({ front, back })
  useEffect(() => {
    latest.current = { front, back }
  })

  // Fills the empty side, so it never replaces something the user wrote.
  // An untouched translation counts as empty: it can be done again in another language.
  const isEmpty = (side: SideName, text: string, other: string) =>
    !text.trim() || (generated?.side === side && generated.text === text && other.trim() !== '')
  const frontEmpty = isEmpty('front', front, back)
  const backEmpty = isEmpty('back', back, front)
  const [from, to]: SideName[] = frontEmpty && !backEmpty ? ['back', 'front'] : ['front', 'back']

  function changeLanguages(next: Languages) {
    saveLanguages(deck, next)
    setLanguages(next)
    setError('')
  }

  function chooseLanguage(side: SideName, lang: string) {
    const other = side === 'front' ? 'back' : 'front'
    const next = { ...languages, [side]: lang }
    // Picking the language of the other side swaps the two.
    if (!canTranslate(next.front, next.back)) next[other] = languages[side]
    changeLanguages(next)
  }

  async function fillOtherSide() {
    const { [from]: source, [to]: before } = latest.current
    setTranslating(true)
    setError('')
    try {
      const result = await translate(source.trim(), languages[from], languages[to])
      // The user may have typed or saved the card in the meantime.
      if (latest.current[from] === source && latest.current[to] === before) {
        ;(to === 'back' ? setBack : setFront)(result)
        setGenerated({ side: to, text: result })
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setTranslating(false)
    }
  }

  // The dictionary explains the foreign word, wherever it is written.
  const wordSide: SideName =
    languages.front.startsWith('vi') && !languages.back.startsWith('vi') ? 'back' : 'front'
  const meaningSide: SideName = wordSide === 'front' ? 'back' : 'front'

  async function search(find: () => Promise<Found>) {
    const { [wordSide]: word } = latest.current
    setLookingUp(true)
    setError('')
    try {
      const result = await find()
      // The user may have gone on to another word.
      if (latest.current[wordSide] !== word) return
      setFound(result)
      // On a computer the form may be at the bottom of the screen.
      requestAnimationFrame(() =>
        form.current?.querySelector('.word-picker')?.scrollIntoView({ block: 'nearest' }),
      )
    } catch (e) {
      setError(errorText(e))
    } finally {
      setLookingUp(false)
    }
  }

  /** The main meaning of the card. It also fills the other side while that is empty. */
  async function pick(sense: Sense) {
    if (!found) return
    const senses = [sense, ...found.entry.senses.filter((s) => s !== sense)]
    setFound({ ...found, entry: { ...found.entry, senses } })
    if (!(meaningSide === 'back' ? backEmpty : frontEmpty)) return
    const before = latest.current
    const fill = (result: string) => {
      if (latest.current.front !== before.front || latest.current.back !== before.back) return
      ;(meaningSide === 'back' ? setBack : setFront)(result)
      setGenerated({ side: meaningSide, text: result })
    }
    setError('')
    if (!canTranslate('en-US', languages[meaningSide])) return fill(sense.meaning)
    setTranslating(true)
    try {
      fill(await translate(sense.meaning, 'en-US', languages[meaningSide]))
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
      await onSubmit({ front: front.trim(), back: back.trim(), entry })
      if (!card) {
        setFront('')
        setBack('')
        setGenerated(null)
        setFound(null)
        setAdded((count) => count + 1)
        form.current?.querySelector('textarea')?.focus()
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const lookUpButton = (side: SideName) =>
    side === wordSide && canLookUp(languages[side]) ? (
      <button
        type="button"
        className="btn btn-plain rounded-full px-2.5"
        title="Xem phiên âm, nghĩa, ví dụ và từ đồng nghĩa"
        aria-busy={lookingUp}
        disabled={!(side === 'front' ? front : back).trim() || lookingUp}
        onClick={() => search(() => lookUp(latest.current[side], languages[side]))}
      >
        <span className={lookingUp ? 'animate-pulse' : ''}>
          <Icon name="book" />
        </span>
        Tra từ
      </button>
    ) : null

  return (
    <form ref={form} onSubmit={submit} className="@container">
      {/* On a narrow form the translate bar sits between the two sides. */}
      <div className="composer grid @lg:grid-cols-2">
        <Side
          className="order-1"
          label="Mặt trước"
          lang={deck.front_lang}
          value={front}
          onChange={setFront}
          onError={setError}
          lookUp={lookUpButton('front')}
        />
        <Side
          className="order-3 @lg:order-2 @lg:border-l @lg:border-line"
          label="Mặt sau"
          lang={deck.back_lang}
          value={back}
          onChange={setBack}
          onError={setError}
          lookUp={lookUpButton('back')}
        />
        <div
          role="group"
          aria-label="Dịch"
          className="order-2 grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1 border-y border-line p-2 @lg:order-3 @lg:col-span-2 @lg:border-b-0"
        >
          <LanguageSelect
            compact
            label="Dịch từ"
            value={languages[from]}
            disabled={translating}
            onChange={(lang) => chooseLanguage(from, lang)}
          />
          <button
            type="button"
            className="btn btn-plain px-2 text-ink"
            aria-label="Đổi chiều dịch"
            title="Đổi chiều dịch"
            disabled={translating}
            onClick={() => changeLanguages({ front: languages.back, back: languages.front })}
          >
            <Icon name="swap" />
          </button>
          <LanguageSelect
            compact
            label="Sang"
            value={languages[to]}
            disabled={translating}
            onChange={(lang) => chooseLanguage(to, lang)}
          />
          <button
            type="button"
            className="btn ml-1 px-3"
            title="Điền mặt còn trống bằng bản dịch của MyMemory"
            aria-busy={translating}
            disabled={
              frontEmpty === backEmpty ||
              translating ||
              !canTranslate(languages.front, languages.back)
            }
            onClick={fillOtherSide}
          >
            <span className={translating ? 'animate-pulse' : ''}>
              <Icon name="translate" />
            </span>
            Dịch
          </button>
        </div>
        {entry && (
          <WordPicker
            entry={entry}
            lang={languages[wordSide]}
            base={found!.base}
            busy={translating || lookingUp}
            hint={
              (meaningSide === 'back' ? backEmpty : frontEmpty)
                ? `Chạm vào một nghĩa để điền ${meaningSide === 'back' ? 'mặt sau' : 'mặt trước'}. Tất cả được lưu cùng thẻ.`
                : 'Nghĩa đầu tiên là nghĩa chính. Chạm vào nghĩa khác để đổi.'
            }
            onPick={pick}
            onBase={() => search(() => lookUpBase(found!, languages[wordSide]))}
            onRemove={() => setFound(null)}
          />
        )}
        <div className="order-5 border-t border-line p-3 @lg:col-span-2">
          {error && (
            <p role="alert" className="mb-3 text-sm text-red">
              {error}
            </p>
          )}
          <div className="flex items-center gap-2">
            {onDelete && (
              <button
                type="button"
                className="btn btn-plain btn-danger px-3"
                aria-label="Xóa thẻ này khỏi bộ"
                title="Xóa thẻ"
                onClick={onDelete}
              >
                <Icon name="trash" />
              </button>
            )}
            <p role="status" className="hidden min-w-0 flex-1 text-sm text-muted @lg:block">
              {added > 0
                ? `Đã thêm ${added} thẻ`
                : card
                  ? 'Bấm Enter để lưu'
                  : 'Enter: qua mặt kia, rồi lưu'}
            </p>
            {onCancel && (
              <button type="button" className="btn btn-plain min-h-12" onClick={onCancel}>
                {added > 0 ? 'Xong' : 'Hủy'}
              </button>
            )}
            <button
              className="btn btn-primary min-h-12 flex-1 @lg:flex-none @lg:px-8"
              disabled={busy}
            >
              {submitLabel}
            </button>
          </div>
          {added > 0 && (
            <p role="status" className="mt-2 text-center text-sm text-muted @lg:hidden">
              Đã thêm {added} thẻ
            </p>
          )}
        </div>
      </div>
    </form>
  )
}

interface SideProps {
  className: string
  label: string
  lang: string
  value: string
  onChange(update: (text: string) => string): void
  onError(message: string): void
  lookUp: ReactNode
}

function Side({ className, label, lang, value, onChange, onError, lookUp }: SideProps) {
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

  // Enter goes to the other side while that is empty, then saves. Shift+Enter
  // starts a new line. isComposing keeps Enter working inside Vietnamese,
  // Japanese and Chinese input methods.
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      const form = event.currentTarget.form!
      const empty = [...form.querySelectorAll('textarea')].find((side) => !side.value.trim())
      if (empty && empty !== event.currentTarget) empty.focus()
      else form.requestSubmit()
    }
  }

  return (
    <div className={`side ${className}`}>
      <label htmlFor={id} className="block pl-4 pt-3 text-sm font-semibold text-ink">
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={2000}
        lang={lang}
        enterKeyHint="next"
        value={value}
        onChange={(e) => {
          const text = e.target.value
          onChange(() => text)
        }}
        onKeyDown={onKeyDown}
      />
      {/* After the text in the DOM, so that Tab reaches the text first. */}
      <span className="absolute right-1 top-0.5 flex items-center text-sm">
        {listening && <span className="text-red">Đang nghe</span>}
        {!listening && lookUp}
        {canSpeak && (
          <button
            type="button"
            className="btn btn-plain rounded-full px-3"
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
            className={`btn btn-plain rounded-full px-3 ${listening ? 'animate-ripple bg-red-fill text-white' : 'text-ink'}`}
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
  )
}
