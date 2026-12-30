// Passages for dictation. They stay on this device.
import { LANGUAGES } from './speech'

const KEY = 'flashcard.dictation'
const LONG = 110

export interface Passage {
  lang: string
  text: string
}

export const SAMPLES: Record<string, string> = {
  'vi-VN':
    'Sáng nay trời mát và có gió nhẹ. Tôi pha một tách trà rồi ngồi bên cửa sổ. Ngoài sân, mấy chú chim đang hót.',
  'en-US':
    'The morning was cool and quiet. I made a cup of tea and sat by the window. Two small birds were singing in the garden.',
  'en-GB':
    'We missed the first train by a minute. The next one was almost empty, so we chose our favourite seats. By noon we could see the sea.',
  'ja-JP': '今朝は涼しくて静かでした。お茶をいれて、窓のそばに座りました。庭で鳥が鳴いています。',
  'ko-KR':
    '오늘 아침은 시원하고 조용했어요. 차를 한 잔 만들어서 창가에 앉았어요. 마당에서 새들이 노래하고 있어요.',
  'zh-CN': '今天早上很凉快。我泡了一杯茶，坐在窗边。院子里有两只小鸟在唱歌。',
  'fr-FR':
    'Ce matin, il faisait frais et calme. J’ai préparé une tasse de thé. Deux petits oiseaux chantaient dans le jardin.',
  'de-DE':
    'Heute Morgen war es kühl und ruhig. Ich habe mir eine Tasse Tee gemacht. Im Garten sangen zwei kleine Vögel.',
}

export function readPassage(): Passage {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (saved.lang in LANGUAGES && typeof saved.text === 'string') return saved
  } catch {
    // Nothing saved yet.
  }
  return { lang: 'en-US', text: '' }
}

export const savePassage = (passage: Passage) => localStorage.setItem(KEY, JSON.stringify(passage))

/** One entry for each thing to read aloud. Long sentences are cut at a comma. */
export function splitSentences(text: string, lang: string): string[] {
  const segmenter = new Intl.Segmenter(lang, { granularity: 'sentence' })
  return text
    .split(/\n+/)
    .flatMap((line) => [...segmenter.segment(line)].map((part) => part.segment.trim()))
    .flatMap(shorten)
    .filter((sentence) => /[\p{L}\p{N}]/u.test(sentence))
}

function shorten(sentence: string): string[] {
  if (sentence.length <= LONG) return [sentence]
  const pieces: string[] = []
  for (const clause of sentence.match(/[^,;:，、；：]+[,;:，、；：]*\s*/g) ?? [sentence]) {
    const last = pieces.at(-1)
    if (last !== undefined && last.length + clause.length <= LONG) {
      pieces[pieces.length - 1] = last + clause
    } else pieces.push(clause)
  }
  return pieces.map((piece) => piece.trim())
}
