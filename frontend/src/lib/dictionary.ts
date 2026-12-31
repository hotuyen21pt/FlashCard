import type { CardText } from './api'
import { normalize } from './diff'

// Free Dictionary API: free and without a key. Its words come from Wiktionary, which
// may be reused under CC BY-SA when it is named as the source. Like translating, the
// browser calls it directly. Only the word and its language are sent.
const URL_BASE = 'https://freedictionaryapi.com/api/v1/entries'
/** It has no Chinese. */
const COVERED = ['en', 'ja', 'ko', 'fr', 'de', 'vi']

// Keep in step with WordEntry in backend/app/schemas.py.
const MAX_WORD = 100
const MAX_SENSES = 6
const MAX_PER_KIND = 4
const MAX_EXAMPLES = 2
const MAX_SYNONYMS = 6
const LONGEST = { sound: 100, meaning: 500, example: 200, synonym: 60 }

export interface Sense {
  /** Such as "động từ". */
  kind: string
  meaning: string
  examples: string[]
  synonyms: string[]
}
/** What a dictionary says about the word on a card. It is stored with the card. */
export interface WordEntry {
  word: string
  sounds: { region: 'UK' | 'US' | ''; text: string }[]
  /** The one that the card is about comes first. */
  senses: Sense[]
}
export interface Found {
  entry: WordEntry
  /** For "went" this is "go", where the real explanation is. */
  base: string | null
}

const KINDS: Record<string, string> = {
  noun: 'danh từ',
  verb: 'động từ',
  adjective: 'tính từ',
  adverb: 'trạng từ',
  pronoun: 'đại từ',
  preposition: 'giới từ',
  conjunction: 'liên từ',
  interjection: 'thán từ',
  determiner: 'từ hạn định',
  article: 'mạo từ',
  numeral: 'số từ',
  phrase: 'cụm từ',
  'prepositional phrase': 'cụm từ',
  idiom: 'thành ngữ',
  proverb: 'tục ngữ',
  name: 'tên riêng',
}
const OLD = ['obsolete', 'archaic', 'dated', 'historical', 'nonstandard', 'dialectal']

export const canLookUp = (lang: string) => COVERED.includes(lang.split('-')[0])

/** An entry belongs to the side that shows its word, also after the card was changed. */
export const isAbout = (entry: WordEntry | null | undefined, text: string): entry is WordEntry =>
  !!entry && normalize(entry.word) === normalize(text)
export const entryFor = (entry: WordEntry | null | undefined, { front, back }: CardText) =>
  isAbout(entry, front) || isAbout(entry, back) ? entry : null

// What the service sends. Everything is checked: it is not our server.
type Json = Record<string, unknown>
const all = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const list = (value: unknown) =>
  all(value).filter((v): v is Json => typeof v === 'object' && v !== null)
const words = (value: unknown) => all(value).filter((v): v is string => typeof v === 'string')
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const unique = (all: string[]) => [...new Set(all)]

function soundsOf(entries: Json[], lang: string): WordEntry['sounds'] {
  const sounds = entries
    .flatMap((entry) => list(entry.pronunciations))
    .filter((p) => p.type === 'ipa' && text(p.text) && text(p.text).length <= LONGEST.sound)
    .map((p) => ({ text: text(p.text), tags: words(p.tags) }))
  if (lang !== 'en') {
    const reading = entries
      .flatMap((entry) => list(entry.forms))
      .find((form) => words(form.tags).includes('romanization'))
    return unique([text(reading?.word), sounds[0]?.text ?? ''])
      .filter((sound) => sound && sound.length <= LONGEST.sound)
      .map((sound) => ({ region: '', text: sound }))
  }
  // The first name is the usual accent of that country; the others are local ones.
  const pick = (...accents: string[]) =>
    accents.map((accent) => sounds.find((p) => p.tags.includes(accent))).find(Boolean)
  const uk = pick('Received Pronunciation', 'UK')
  const us = pick('General American', 'US')
  // Learners' dictionaries write a plain r.
  const plain = (sound: string) => sound.replaceAll('ɹ', 'r')
  if (!uk && !us) return sounds[0] ? [{ region: '', text: plain(sounds[0].text) }] : []
  return [
    ...(uk ? [{ region: 'UK' as const, text: plain(uk.text) }] : []),
    ...(us ? [{ region: 'US' as const, text: plain(us.text) }] : []),
  ]
}

function synonymsOf(value: unknown, word: string) {
  return unique(words(value))
    .filter((s) => s.length <= LONGEST.synonym && normalize(s) !== normalize(word))
    .slice(0, MAX_SYNONYMS)
}

function sensesOf(entry: Json, word: string): Sense[] {
  const kind = text(entry.partOfSpeech)
  const known = list(entry.senses).filter((sense) => text(sense.definition))
  const current = known.filter((sense) => !words(sense.tags).some((tag) => OLD.includes(tag)))
  const senses = (current.length > 0 ? current : known).slice(0, MAX_PER_KIND).map((sense) => ({
    kind: KINDS[kind] ?? kind.slice(0, 40),
    meaning: text(sense.definition).slice(0, LONGEST.meaning),
    examples: words(sense.examples)
      .map((example) => example.trim())
      // Verses and long quotations are hard to learn from.
      .filter((example) => example && example.length <= LONGEST.example && !example.includes('\n'))
      .sort((a, b) => a.length - b.length)
      .slice(0, MAX_EXAMPLES),
    synonyms: synonymsOf(sense.synonyms, word),
  }))
  // Some synonyms are given for the whole word. They go with its main meaning.
  if (senses[0]?.synonyms.length === 0) senses[0].synonyms = synonymsOf(entry.synonyms, word)
  return senses
}

async function fetchEntries(word: string, lang: string): Promise<Json[]> {
  let response: Response
  try {
    response = await fetch(`${URL_BASE}/${lang}/${encodeURIComponent(word)}`, {
      signal: AbortSignal.timeout(12_000),
      referrerPolicy: 'no-referrer',
    })
    if (response.status === 404) return []
    if (response.ok) return list((await response.json()).entries)
  } catch {
    throw new Error('Không kết nối được từ điển. Hãy thử lại sau.')
  }
  throw new Error(
    response.status === 429
      ? 'Tra từ quá nhanh, từ điển tạm chặn. Hãy đợi ít phút rồi thử lại.'
      : 'Từ điển đang gặp lỗi. Hãy thử lại sau.',
  )
}

export async function lookUp(typed: string, language: string): Promise<Found> {
  const word = typed.trim()
  if (word.length > MAX_WORD || word.includes('\n')) {
    throw new Error('Từ điển chỉ tra được từng từ hoặc cụm từ ngắn.')
  }
  const lang = language.split('-')[0]
  let entries = await fetchEntries(word, lang)
  // Phones like to start with a capital, and "Borrow" is only a surname. German nouns need theirs.
  const small = word.toLowerCase()
  const onlyNames = entries.every((entry) => entry.partOfSpeech === 'name')
  if (onlyNames && small !== word) {
    const others = await fetchEntries(small, lang)
    if (others.length > 0) entries = others
  }
  const useful = entries.filter((entry) => entry.partOfSpeech !== 'name')
  if (useful.length > 0) entries = useful
  const senses = entries.flatMap((entry) => sensesOf(entry, word)).slice(0, MAX_SENSES)
  if (senses.length === 0) {
    throw new Error('Từ điển không có từ này. Hãy kiểm tra chính tả và ngôn ngữ của mặt thẻ.')
  }
  const first = list(entries[0].senses)[0]
  const isForm = words(first?.tags).includes('form of')
  const base = isForm ? / of ([\p{L}' -]+)$/u.exec(text(first.definition))?.[1] : null
  return { entry: { word, sounds: soundsOf(entries, lang), senses }, base: base ?? null }
}

/** The explanation of "go" on a card about "went", which keeps its own sound. */
export async function lookUpBase({ entry, base }: Found, language: string): Promise<Found> {
  const found = await lookUp(base!, language)
  return { entry: { ...entry, senses: found.entry.senses }, base: null }
}
