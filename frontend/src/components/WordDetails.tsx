import type { Sense, WordEntry } from '../lib/dictionary'
import { Icon } from './Icon'

const REGIONS = { UK: 'Anh', US: 'Mỹ', '': '' }

/** How the word sounds, such as: Anh /ˈbɒrəʊ/ Mỹ /ˈbɑr.oʊ/ */
export function Sounds({ entry, className = '' }: { entry: WordEntry; className?: string }) {
  if (entry.sounds.length === 0) return null
  return (
    <span className={`flex flex-wrap gap-x-4 gap-y-0.5 ${className}`}>
      {entry.sounds.map(({ region, text }) => (
        <span key={region + text} className="whitespace-nowrap">
          {region && <span className="mr-1 text-xs font-semibold">{REGIONS[region]}</span>}
          <span className="phonetic">{text}</span>
        </span>
      ))}
    </span>
  )
}

/** The word that is learned stands out, also as "borrowed" or "borrowing". */
function Example({ text, word }: { text: string; word: string }) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped}\\p{L}*)`, 'giu'))
  return parts.map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
}

export function SenseText({ sense, word, lang }: { sense: Sense; word: string; lang: string }) {
  return (
    <>
      <span className="block">
        {sense.kind && <em className="mr-1.5 text-sm text-muted">{sense.kind}</em>}
        <span lang="en">{sense.meaning}</span>
      </span>
      {sense.examples.map((example) => (
        <span key={example} lang={lang} className="example">
          <Example text={example} word={word} />
        </span>
      ))}
      {sense.synonyms.length > 0 && (
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-muted">Đồng nghĩa</span>
          {sense.synonyms.map((synonym) => (
            <span key={synonym} lang={lang} className="synonym">
              {synonym}
            </span>
          ))}
        </span>
      )}
    </>
  )
}

/** For the back of a card: the main meaning in full, then the others. */
export function WordDetails({ entry, lang }: { entry: WordEntry; lang: string }) {
  return (
    <ol className="word-details" aria-label="Nghĩa trong từ điển">
      {entry.senses.map((sense, i) => (
        <li key={i}>
          <SenseText sense={sense} word={entry.word} lang={lang} />
        </li>
      ))}
    </ol>
  )
}

export function WordSource({ word }: { word: string }) {
  return (
    <p className="text-xs text-muted">
      Nguồn:{' '}
      <a
        href={`https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`}
        target="_blank"
        rel="noreferrer"
        className="underline"
      >
        Wiktionary
      </a>{' '}
      (CC BY-SA)
    </p>
  )
}

interface PickerProps {
  entry: WordEntry
  lang: string
  hint: string
  /** While the meaning is being translated. */
  busy: boolean
  base: string | null
  onPick(sense: Sense): void
  onBase(): void
  onRemove(): void
}

/** In the form: everything that will be saved with the card. A tap chooses the main meaning. */
export function WordPicker(props: PickerProps) {
  const { entry, lang, base, busy } = props
  return (
    <section aria-label="Từ điển" className="word-picker">
      <div className="flex items-start gap-2 pl-4 pr-1 pt-2">
        <div className="min-w-0 flex-1 pt-1.5">
          <Sounds entry={entry} />
          <p className="text-sm text-muted">{props.hint}</p>
        </div>
        <button
          type="button"
          className="btn btn-plain px-3"
          aria-label="Bỏ phần từ điển"
          title="Bỏ phần từ điển"
          onClick={props.onRemove}
        >
          <Icon name="close" />
        </button>
      </div>
      {base && (
        <button type="button" className="btn mx-4 my-1" disabled={busy} onClick={props.onBase}>
          Xem nghĩa của từ gốc: {base}
        </button>
      )}
      <ul className="p-2">
        {entry.senses.map((sense, i) => (
          <li key={sense.kind + sense.meaning}>
            <button
              type="button"
              className="sense"
              aria-pressed={i === 0}
              disabled={busy}
              onClick={() => props.onPick(sense)}
            >
              <SenseText sense={sense} word={entry.word} lang={lang} />
            </button>
          </li>
        ))}
      </ul>
      <div className="px-4 pb-3">
        <WordSource word={entry.word} />
      </div>
    </section>
  )
}
