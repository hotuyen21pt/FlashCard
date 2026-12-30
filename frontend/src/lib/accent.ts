import type { CSSProperties } from 'react'

// White text on each of these passes WCAG AA. The CSS derives every tint.
const ACCENTS = ['#c8434d', '#2f66b0', '#2b7a58', '#6b4fb3', '#a86608', '#17758a']

/** Red and amber blend towards pink. The other way they would turn olive. */
const WARM = ['#c8434d', '#c23340', '#a86608']

export const accent = (color: string) =>
  ({ '--accent': color, '--turn': WARM.includes(color) ? -50 : 50 }) as CSSProperties

/** A deck keeps the same colour everywhere, because it comes from its id. */
export const accentStyle = (deckId: string) =>
  accent(ACCENTS[parseInt(deckId.slice(0, 6), 16) % ACCENTS.length])

/** With class "morph": the box of a deck on one page grows into its box on the next. */
export const morphStyle = (deckId: string) => ({ '--morph': `deck-${deckId}` }) as CSSProperties
