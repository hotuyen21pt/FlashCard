// A pasted list: one card on each line, with the two sides next to each other.
import type { CardText } from './api'

export const MAX_IMPORT = 200
/** As in backend/app/schemas.py. */
const MAX_TEXT = 2000
/** Between the sides, the surest sign first. A comma or a hyphen inside a word does not count. */
const BETWEEN = [/\t+/, /\s+[-–—=|]\s+/, /\s*[=|]\s*/, /\s*;\s*/, /\s*:\s+/, /\s*,\s+/]

/** Excel puts quotes around a cell with a line break or a quote in it. */
function linesOf(text: string) {
  const joined = text.replace(
    /(^|[\t\n])"((?:[^"]|"")*)"(?=[\t\n]|$)/g,
    (_, start, cell) => start + cell.replace(/""/g, '"').replace(/\s*\n\s*/g, ' '),
  )
  return joined.split('\n').map((line) => line.trim())
}

function split(line: string): CardText | null {
  for (const sign of BETWEEN) {
    const found = sign.exec(line)
    if (!found) continue
    const front = line.slice(0, found.index).trim()
    // A third column is not part of the card.
    const back = line
      .slice(found.index + found[0].length)
      .split('\t')[0]
      .trim()
    if (front && back && front.length <= MAX_TEXT && back.length <= MAX_TEXT) return { front, back }
  }
  return null
}

export function readList(text: string, known: string[]) {
  const seen = new Set(known.map((front) => front.trim().toLowerCase()))
  const cards: CardText[] = []
  const unclear: string[] = []
  let repeated = 0
  for (const line of linesOf(text.replace(/\r\n?/g, '\n'))) {
    if (!line) continue
    const card = split(line)
    if (!card) {
      unclear.push(line)
    } else if (seen.has(card.front.toLowerCase())) {
      repeated++
    } else {
      seen.add(card.front.toLowerCase())
      cards.push(card)
    }
  }
  return {
    cards: cards.slice(0, MAX_IMPORT),
    left: Math.max(0, cards.length - MAX_IMPORT),
    unclear,
    repeated,
  }
}
