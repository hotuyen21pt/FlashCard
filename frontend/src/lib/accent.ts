import type { CSSProperties } from 'react'

// The place in these two lists is what the server stores, so only add at the end,
// and keep the limits in backend/app/schemas.py and the database in step.
// White text on each colour passes WCAG AA. The CSS derives every tint.
export const COLORS: [name: string, color: string][] = [
  ['Đỏ', '#c8434d'],
  ['Xanh dương', '#2f66b0'],
  ['Xanh lá', '#2b7a58'],
  ['Tím', '#6b4fb3'],
  ['Cam', '#a86608'],
  ['Xanh ngọc', '#17758a'],
]
export const PICTURES = ['Núi', 'Sóng biển', 'Lá cây', 'Cầu vồng', 'Bong bóng', 'Hành tinh']

/** Red and amber blend towards pink. The other way they would turn olive. */
const WARM = ['#c8434d', '#c23340', '#a86608']

export const accent = (color: string) =>
  ({ '--accent': color, '--turn': WARM.includes(color) ? -50 : 50 }) as CSSProperties

export interface Cover {
  id: string
  color?: number | null
  picture?: number | null
}

/** What the user chose, or else a choice that comes from the id and so never changes. */
export const colorOf = ({ id, color }: Cover) =>
  color ?? parseInt(id.slice(0, 6), 16) % COLORS.length
export const pictureOf = ({ id, picture }: Cover) =>
  picture ?? parseInt(id.slice(-6), 16) % PICTURES.length

export const accentStyle = (deck: Cover) => accent(COLORS[colorOf(deck)][1])

/** With class "morph": the box of a deck on one page grows into its box on the next. */
export const morphStyle = (deckId: string) => ({ '--morph': `deck-${deckId}` }) as CSSProperties
