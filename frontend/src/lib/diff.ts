export interface Part {
  text: string
  same: boolean
}

/** Capitals, spacing and full-width letters do not count as spelling mistakes. */
export const normalize = (text: string) =>
  text.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ')

/** Marks which characters of each text belong to their longest common sequence. */
export function compare(typed: string, answer: string): { typed: Part[]; answer: Part[] } {
  const a = [...typed.normalize('NFC')]
  const b = [...answer.normalize('NFC')]
  const equal = (i: number, j: number) => a[i].toLowerCase() === b[j].toLowerCase()
  const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = equal(i, j)
        ? table[i + 1][j + 1] + 1
        : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  const result = { typed: [] as Part[], answer: [] as Part[] }
  const push = (parts: Part[], text: string, same: boolean) => {
    const last = parts.at(-1)
    if (last?.same === same) last.text += text
    else parts.push({ text, same })
  }
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && equal(i, j)) {
      push(result.typed, a[i++], true)
      push(result.answer, b[j++], true)
    } else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) {
      push(result.typed, a[i++], false)
    } else {
      push(result.answer, b[j++], false)
    }
  }
  return result
}
