import type { DeckFields } from './api'
import { normalize } from './diff'
import { LANGUAGES } from './speech'

// MyMemory: free and without a key. The browser calls it directly, because the
// daily allowance counts per IP address and a server would share one with everybody.
const URL_BASE = 'https://api.mymemory.translated.net/get'
const MAX_BYTES = 500

/** "en-US" and "en-GB" are the same language here, but Chinese needs its region. */
const code = (lang: string) => (lang.startsWith('zh') ? lang : lang.split('-')[0])

export const canTranslate = (from: string, to: string) => code(from) !== code(to)

/** The service returns text with HTML entities, such as &#39;. */
const decode = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html').documentElement.textContent?.trim() ?? ''

export async function translate(text: string, from: string, to: string): Promise<string> {
  if (new TextEncoder().encode(text).length > MAX_BYTES) {
    throw new Error('Đoạn này quá dài để dịch. Hãy dịch từng câu ngắn.')
  }
  const query = new URLSearchParams({ q: text, langpair: `${code(from)}|${code(to)}` })
  let status: number
  let result = ''
  let quotaFinished = false
  try {
    const response = await fetch(`${URL_BASE}?${query}`, { signal: AbortSignal.timeout(10_000) })
    const body = await response.json()
    // Errors can arrive with HTTP 200 and the real status in the body.
    status = Number(body.responseStatus)
    result = decode(String(body.responseData?.translatedText ?? ''))
    quotaFinished = body.quotaFinished === true
  } catch {
    throw new Error('Không kết nối được dịch vụ dịch. Hãy thử lại sau.')
  }
  if (status === 429 || quotaFinished || result.startsWith('MYMEMORY WARNING')) {
    throw new Error('Hôm nay đã hết lượt dịch miễn phí. Hãy thử lại vào ngày mai.')
  }
  if (status !== 200 || !result) {
    throw new Error('Không dịch được đoạn này. Hãy tự viết nghĩa.')
  }
  // It repeats the text when the text is not in the language it was told.
  if (normalize(result) === normalize(text)) {
    throw new Error(
      'Bản dịch giống hệt chữ gốc. Hãy kiểm tra ô “Dịch từ” có đúng ngôn ngữ bạn đã gõ không.',
    )
  }
  return result
}

export interface Languages {
  front: string
  back: string
}

// A deck keeps its own choice, until the languages of the deck itself change.
const storageKey = (deck: DeckFields & { id: string }) =>
  `flashcard.translate.${deck.id}.${deck.front_lang}.${deck.back_lang}`

/** The language written on each side, for translating. */
export function readLanguages(deck: DeckFields & { id: string }): Languages {
  const [front, back] = localStorage.getItem(storageKey(deck))?.split('|') ?? []
  return front in LANGUAGES && back in LANGUAGES
    ? { front, back }
    : { front: deck.front_lang, back: deck.back_lang }
}

export function saveLanguages(deck: DeckFields & { id: string }, { front, back }: Languages) {
  localStorage.setItem(storageKey(deck), `${front}|${back}`)
}
