import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { LanguageSelect } from '../components/LanguageSelect'
import { Marked } from '../components/Marked'
import { Notebook } from '../components/Notebook'
import { MusicPlayer } from '../components/MusicPlayer'
import { Scenery } from '../components/Scenery'
import { ThemeToggle } from '../components/ThemeToggle'
import { SoundIcon } from '../components/Wave'
import { accent } from '../lib/accent'
import { readPassage, SAMPLES, savePassage, splitSentences } from '../lib/dictation'
import { compareSentence } from '../lib/diff'
import { feedback } from '../lib/feedback'
import { recordAnswer } from '../lib/progress'
import { canSpeak, speak, stopSpeaking } from '../lib/speech'

const MAX_TEXT = 5000
const SPEEDS: [label: string, rate: number][] = [
  ['Chậm', 0.6],
  ['Vừa', 0.8],
  ['Thường', 1],
]
const SPEED_KEY = 'flashcard.dictationSpeed'

const unitName = (lang: string) => (/^(ja|zh)/.test(lang) ? 'chữ' : 'từ')

type Result = ReturnType<typeof compareSentence> & { sentence: string }

/** The app reads a passage sentence by sentence and the user writes it down. */
export function Dictation() {
  const [passage, setPassage] = useState(readPassage)
  const [sentences, setSentences] = useState<string[] | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => stopSpeaking, [])

  function start(list: string[]) {
    savePassage(passage)
    setSentences(list)
    setRound((old) => old + 1)
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-10 pt-5" style={accent('#17758a')}>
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
      <Notebook
        className="mt-11"
        left={
          <>
            <div className="cover notebook-cover flex items-center gap-3 px-5 pb-8 pt-8 sm:px-8">
              <span className="grid size-10 shrink-0 -rotate-6 place-items-center rounded-xl bg-white text-accent shadow-md">
                <Icon name="headphones" />
              </span>
              <h1 className="title text-4xl sm:text-5xl">Chép chính tả</h1>
            </div>
            <div className="p-4 sm:p-6">
              {!canSpeak ? (
                <p>Trình duyệt này không đọc được thành tiếng. Hãy thử Chrome, Edge hoặc Safari.</p>
              ) : sentences ? (
                <Practice
                  key={round}
                  sentences={sentences}
                  lang={passage.lang}
                  onRestart={start}
                  onLeave={() => {
                    stopSpeaking()
                    setSentences(null)
                  }}
                />
              ) : (
                <Setup passage={passage} onChange={setPassage} onStart={start} />
              )}
            </div>
          </>
        }
      />
    </main>
  )
}

interface SetupProps {
  passage: ReturnType<typeof readPassage>
  onChange(passage: SetupProps['passage']): void
  onStart(sentences: string[]): void
}

function Setup({ passage, onChange, onStart }: SetupProps) {
  const { lang, text } = passage
  const sentences = splitSentences(text, lang)
  const isSample = Object.values(SAMPLES).includes(text)
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (sentences.length > 0) onStart(sentences)
      }}
    >
      <p className="text-muted">
        Dán một đoạn văn. App đọc từng câu, bạn nghe rồi chép lại, chỗ sai sẽ được tô màu.
      </p>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
        <LanguageSelect
          label="Đọc bằng"
          value={lang}
          onChange={(next) =>
            // A sample follows the language; the user's own text stays.
            onChange({ lang: next, text: isSample ? SAMPLES[next] : text })
          }
        />
        <button
          type="button"
          className="btn min-h-12"
          disabled={text === SAMPLES[lang]}
          onClick={() => onChange({ lang, text: SAMPLES[lang] })}
        >
          Dùng bài mẫu
        </button>
      </div>
      <label className="block">
        <span className="label">Đoạn văn</span>
        <textarea
          className="field min-h-44 leading-relaxed"
          rows={7}
          maxLength={MAX_TEXT}
          lang={lang}
          placeholder="Dán hoặc gõ đoạn văn ở đây"
          value={text}
          onChange={(e) => onChange({ lang, text: e.target.value })}
        />
      </label>
      <button className="btn btn-primary min-h-13 w-full text-lg" disabled={sentences.length === 0}>
        <Icon name="play" />
        {sentences.length > 0 ? `Bắt đầu, ${sentences.length} câu` : 'Bắt đầu'}
      </button>
    </form>
  )
}

interface PracticeProps {
  sentences: string[]
  lang: string
  onRestart(sentences: string[]): void
  onLeave(): void
}

function Practice({ sentences, lang, onRestart, onLeave }: PracticeProps) {
  const [index, setIndex] = useState(0)
  const [text, setText] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [message, setMessage] = useState('')
  const [rate, setRate] = useState(() => {
    const saved = Number(localStorage.getItem(SPEED_KEY))
    return SPEEDS.some(([, value]) => value === saved) ? saved : 0.8
  })
  const input = useRef<HTMLTextAreaElement>(null)
  const sentence = sentences[index] as string | undefined
  const result = results[index] as Result | undefined

  const read = (speed = rate) => {
    if (sentence) setMessage(speak(sentence, lang, speed) ?? '')
  }

  useEffect(() => {
    read()
    input.current?.focus()
    // Only a new sentence is read by itself.
  }, [index])

  function check() {
    if (!sentence || result) return
    stopSpeaking()
    const compared = compareSentence(text, sentence, lang)
    setResults([...results, { ...compared, sentence }])
    feedback.answer(compared.correct)
    recordAnswer(compared.correct)
  }

  function next() {
    stopSpeaking()
    setText('')
    setIndex(index + 1)
    if (index + 1 === sentences.length) feedback.done()
  }

  // isComposing: Enter also accepts a word in Vietnamese, Japanese and Chinese input methods.
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (event.shiftKey) read()
    else if (result) next()
    else if (text.trim()) check()
  }

  if (!sentence)
    return <Summary results={results} lang={lang} onRestart={onRestart} onLeave={onLeave} />

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="shrink-0 text-sm font-medium">
          Câu {index + 1} / {sentences.length}
        </span>
        <div aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full origin-left rounded-full bg-accent-line transition-transform duration-500 ease-settle"
            style={{ transform: `scaleX(${(index + (result ? 1 : 0)) / sentences.length})` }}
          />
        </div>
        <button type="button" className="btn btn-plain -mr-3 text-sm" onClick={onLeave}>
          Đổi bài
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft p-3">
        <button
          type="button"
          className="btn btn-primary min-h-13 w-full rounded-xl px-5 sm:w-auto"
          onClick={() => read()}
        >
          <SoundIcon />
          Nghe lại
        </button>
        <div
          role="group"
          aria-label="Tốc độ đọc"
          className="flex flex-1 justify-center gap-1 sm:justify-end"
        >
          {SPEEDS.map(([label, value]) => (
            <button
              key={value}
              type="button"
              aria-pressed={rate === value}
              className="btn btn-plain pill px-3 text-sm"
              onClick={() => {
                setRate(value)
                localStorage.setItem(SPEED_KEY, String(value))
                read(value)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <textarea
        ref={input}
        className="field text-lg leading-relaxed"
        aria-label="Chép lại câu bạn nghe được"
        placeholder="Chép lại câu bạn nghe được"
        rows={2}
        lang={lang}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={1000}
        readOnly={result !== undefined}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {message && (
        <p role="alert" className="text-sm text-red">
          {message}
        </p>
      )}
      {result && (
        <div aria-live="polite" className="animate-rise rounded-2xl border border-line p-4">
          <p className="font-semibold">
            {result.correct
              ? 'Đúng hết!'
              : `Đúng ${result.right} / ${result.total} ${unitName(lang)}`}
          </p>
          <Answer result={result} lang={lang} />
        </div>
      )}
      <div className="flex gap-2.5">
        {!result && (
          <button type="button" className="btn btn-plain min-h-13" onClick={check}>
            Xem đáp án
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary min-h-13 flex-1 text-lg"
          disabled={!result && !text.trim()}
          onClick={result ? next : check}
        >
          {!result ? 'Kiểm tra' : index + 1 < sentences.length ? 'Câu tiếp theo' : 'Xem kết quả'}
        </button>
      </div>
      <p className="hidden text-center text-sm text-muted pointer-fine:block">
        Enter: kiểm tra, rồi qua câu mới. Shift + Enter: nghe lại.
      </p>
    </div>
  )
}

function Answer({ result, lang }: { result: Result; lang: string }) {
  return (
    <div lang={lang} className="mt-2 space-y-1 text-lg leading-relaxed [overflow-wrap:anywhere]">
      {!result.correct && result.typed.length > 0 && (
        <p>
          <span className="sr-only">Bạn chép: </span>
          <Marked parts={result.typed} className="diff-extra" />
        </p>
      )}
      <p className="font-semibold">
        <span className="sr-only">Đáp án: </span>
        <Marked parts={result.answer} className="diff-missing" />
      </p>
    </div>
  )
}

function Summary(props: { results: Result[] } & Omit<PracticeProps, 'sentences'>) {
  const { results, onRestart, onLeave } = props
  const right = results.reduce((sum, result) => sum + result.right, 0)
  const total = results.reduce((sum, result) => sum + result.total, 0)
  const wrong = results.filter((result) => !result.correct)
  return (
    <div className="animate-rise space-y-5">
      <div className="text-center">
        <p className="title mx-auto w-fit text-6xl">{Math.floor((right / total) * 100)}%</p>
        <p className="mt-2 text-muted">
          Đúng {right} / {total} {unitName(props.lang)}, {results.length - wrong.length} /{' '}
          {results.length} câu đúng hết
        </p>
      </div>
      {wrong.length > 0 && (
        <ul className="space-y-2" aria-label="Các câu còn sai">
          {wrong.map((result, i) => (
            <li key={i} className="rounded-2xl border border-line px-4 pb-3 pt-1">
              <Answer result={result} lang={props.lang} />
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-2.5 sm:grid-flow-col sm:auto-cols-fr">
        {wrong.length > 0 && (
          <button
            type="button"
            className="btn btn-primary min-h-13"
            onClick={() => onRestart(wrong.map((result) => result.sentence))}
          >
            Chép lại {wrong.length} câu sai
          </button>
        )}
        <button
          type="button"
          className="btn min-h-13"
          onClick={() => onRestart(results.map((result) => result.sentence))}
        >
          Làm lại cả bài
        </button>
        <button type="button" className="btn min-h-13" onClick={onLeave}>
          Đổi bài
        </button>
      </div>
    </div>
  )
}
