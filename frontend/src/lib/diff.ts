export interface Part {
  text: string
  same: boolean
}

export interface Comparison {
  typed: Part[]
  answer: Part[]
}

/** Capitals, spacing and full-width letters do not count as spelling mistakes. */
export const normalize = (text: string) =>
  text.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ')

/** For searching: "muon" finds "mượn". */
export const searchable = (text: string) =>
  normalize(text).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

/** Marks which units of each text belong to their longest common sequence. */
function align(
  a: string[],
  b: string[],
  equal: (x: string, y: string) => boolean,
  ignored: (unit: string) => boolean = () => false,
): Comparison {
  const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = equal(a[i], b[j])
        ? table[i + 1][j + 1] + 1
        : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  const result: Comparison = { typed: [], answer: [] }
  const push = (parts: Part[], text: string, same: boolean) => {
    const last = parts.at(-1)
    if (last?.same === same) last.text += text
    else parts.push({ text, same })
  }
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && equal(a[i], b[j])) {
      push(result.typed, a[i++], true)
      push(result.answer, b[j++], true)
    } else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) {
      push(result.typed, a[i], ignored(a[i++]))
    } else {
      push(result.answer, b[j], ignored(b[j++]))
    }
  }
  return result
}

/** Compares two words letter by letter. */
export const compare = (typed: string, answer: string) =>
  align(
    [...typed.normalize('NFC')],
    [...answer.normalize('NFC')],
    (x, y) => x.toLowerCase() === y.toLowerCase(),
  )

const withoutPunctuation = (text: string) => normalize(text).replace(/[\p{P}\p{S}\s]/gu, '')

/** Words with the space after them. Japanese and Chinese have no spaces, so there: characters. */
const units = (text: string, lang: string) =>
  /^(ja|zh)/.test(lang)
    ? [...text.trim().normalize('NFC')]
    : (text
        .trim()
        .normalize('NFC')
        .match(/\S+\s*/g) ?? [])

/** Compares a sentence word by word. Punctuation is not read aloud, so it does not count. */
export function compareSentence(typed: string, answer: string, lang: string) {
  const ignored = (unit: string) => withoutPunctuation(unit) === ''
  const wanted = units(answer, lang)
  const parts = align(
    units(typed, lang),
    wanted,
    (x, y) => withoutPunctuation(x) === withoutPunctuation(y),
    ignored,
  )
  const count = (text: string) => units(text, lang).filter((unit) => !ignored(unit)).length
  const right = parts.answer.reduce((sum, part) => sum + (part.same ? count(part.text) : 0), 0)
  return {
    ...parts,
    right,
    total: count(answer),
    correct: [...parts.typed, ...parts.answer].every((part) => part.same),
  }
}
