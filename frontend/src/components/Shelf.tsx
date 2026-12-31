import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { accentStyle, morphStyle, pictureOf } from '../lib/accent'
import type { Deck } from '../lib/api'
import { stateOf } from '../lib/books'
import { deckName, formatDate } from '../lib/format'
import { Icon } from './Icon'
import { takeBook } from './OpeningBook'

/** Small marks for the foot of a spine, in the order of PICTURES. */
const MARKS = [
  'M2 18 9 6l4 6 3-4 6 10z',
  'M2 10q5-6 10 0t10 0M2 16q5-6 10 0t10 0',
  'M12 21C4 15 5 7 12 3c7 4 8 12 0 18zM12 21V9',
  'M3 18a9 9 0 0118 0M8 18a4 4 0 018 0',
  'M9 8a5 5 0 100 10A5 5 0 009 8zM18 4a3 3 0 100 6 3 3 0 000-6z',
  'M12 7a5 5 0 100 10 5 5 0 000-10zM2 16C6 18 19 11 22 7',
]

/** What fits on a spine. The whole name is in the link's label. */
const MAX_NAME = 22
/** Longer names are set smaller. */
const SHORT_NAME = 12

/** More cards make a thicker book. Height and binding only vary, so the row looks real. */
export function sizeOf(deck: Deck) {
  const thick = Math.min(70, 54 + deck.card_count * 0.4)
  const tall = 166 + (parseInt(deck.id.slice(-4), 16) % 5) * 4
  return { thick, tall }
}
function sizeStyle(deck: Deck) {
  const { thick, tall } = sizeOf(deck)
  return { '--thick': `${thick}px`, '--tall': `${tall}px` } as CSSProperties
}
const BINDINGS = ['bands', 'sash', 'lines']
export const bindingOf = (deck: Deck) => BINDINGS[parseInt(deck.id.slice(-5), 16) % BINDINGS.length]

export function BookMark({ deck }: { deck: Deck }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="spine-mark"
    >
      <path d={MARKS[pictureOf(deck)]} />
    </svg>
  )
}

function SpineText({ deck }: { deck: Deck }) {
  const name = deckName(deck)
  return (
    <>
      <span className="spine-label">
        <span className={`spine-title ${name.length > SHORT_NAME ? 'spine-title-long' : ''}`}>
          {name.length > MAX_NAME ? `${name.slice(0, MAX_NAME)}…` : name}
        </span>
        <span className="text-xs font-semibold leading-none">{deck.card_count}</span>
      </span>
      <BookMark deck={deck} />
    </>
  )
}

/** The same spine without the link, for the book that flies. */
export function SpineFace({ deck }: { deck: Deck }) {
  return (
    <div className="binding spine" data-binding={bindingOf(deck)} style={sizeStyle(deck)}>
      <SpineText deck={deck} />
    </div>
  )
}

/** A deck as a book on the shelf. Its cards that are due stick out at the top. */
export function Book(props: {
  deck: Deck
  className: string
  pinned: boolean
  held: boolean
  /** It was dusty when the shelf was last seen. */
  wasDusty: boolean
  /** It was studied just now, and is being put back. */
  returned: boolean
}) {
  const { deck, pinned } = props
  const name = deckName(deck)
  const { known, dusty } = stateOf(deck.id)
  const ribbon = known >= 0.8 ? 'gold' : known >= 0.4 ? 'plain' : null
  const notes = [
    `${name}, ${deck.card_count} thẻ`,
    known > 0 && `đã thuộc ${Math.round(known * 100)}%`,
    dusty && 'lâu chưa ôn',
    pinned && 'đã ghim',
  ].filter(Boolean)
  return (
    <li
      className={`shelf-item ${props.className}`}
      style={{ ...accentStyle(deck), ...sizeStyle(deck) }}
      data-book={deck.id}
      data-held={props.held || undefined}
      data-returned={props.returned || undefined}
      data-dust={dusty ? 'on' : props.wasDusty ? 'gone' : undefined}
    >
      <article className="deck">
        {deck.due_count > 0 && (
          <Link
            to={`/decks/${deck.id}/study?due=1`}
            viewTransition
            className="due-slip"
            aria-label={`Ôn ${deck.due_count} thẻ của ${name}`}
          >
            <span className="text-[0.6875rem] leading-none">Ôn</span>
            <span className="font-display text-lg font-bold leading-none">{deck.due_count}</span>
          </Link>
        )}
        <Link
          to={`/decks/${deck.id}`}
          viewTransition
          style={morphStyle(deck.id)}
          className="binding spine morph"
          data-binding={bindingOf(deck)}
          onClick={(event) => {
            const newTab = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
            if (!newTab && takeBook(deck, event.currentTarget)) event.preventDefault()
          }}
          aria-label={notes.join(', ')}
          title={`${notes.join(', ')}\nNgày ${formatDate(deck.study_date)}`}
          // The cat would cover the cards that stick out.
          data-perch={deck.due_count === 0 ? `book-${deck.id}` : undefined}
        >
          <SpineText deck={deck} />
          {ribbon && <span aria-hidden="true" className="ribbon" data-kind={ribbon} />}
          {pinned && <span aria-hidden="true" className="pin" />}
        </Link>
      </article>
    </li>
  )
}

/** Something else that stands on the shelf, with its name on a tag. */
export function ShelfThing(props: { to: string; label: string; children: ReactNode }) {
  return (
    <li className="shelf-item">
      <Link to={props.to} viewTransition className="shelf-thing">
        {props.children}
        <span className="shelf-tag">{props.label}</span>
      </Link>
    </li>
  )
}

/** The empty place for the next book. */
export function NewBook({ onClick }: { onClick(): void }) {
  return (
    <li className="shelf-item">
      <button type="button" className="new-book" onClick={onClick}>
        <Icon name="plus" />
        <span className="spine-title">Tạo bộ thẻ</span>
      </button>
    </li>
  )
}

/** The book that explains the app. */
export function GuideBook({ onClick }: { onClick(): void }) {
  return (
    <li className="shelf-item">
      <button type="button" className="shelf-thing" onClick={onClick}>
        <svg aria-hidden="true" viewBox="0 0 80 76" className="h-13 w-14 sm:h-19 sm:w-20">
          <path d="M14 10q0-6 6-6h44v60H20q-6 0-6 6z" fill="#7fae95" />
          <path d="M14 70q0-6 6-6h44v8H20q-6 0-6-2z" fill="#fffaf0" />
          <path d="M14 10v60M64 64v8" stroke="#4f7f67" strokeWidth="3" />
          <circle cx="41" cy="33" r="17" fill="#fffaf0" />
          <path
            d="M35 28c0-8 13-8 13 0 0 5-6.500 5-6.500 10M41.500 43.500v.2"
            fill="none"
            stroke="#2f5e49"
            strokeWidth="4.500"
            strokeLinecap="round"
          />
        </svg>
        <span className="shelf-tag">Hướng dẫn</span>
      </button>
    </li>
  )
}

export function DeskCalendar({ streak }: { streak: number }) {
  return (
    <span aria-hidden="true" className="desk-calendar">
      <span className="font-display text-xl font-bold sm:text-3xl leading-none">{streak}</span>
      <span className="text-[0.6875rem] font-medium">ngày liền</span>
    </span>
  )
}

export function Headphones() {
  return (
    <svg aria-hidden="true" viewBox="0 0 80 76" className="h-13 w-14 sm:h-19 sm:w-20" fill="none">
      <path d="M12 50V40a28 28 0 0156 0v10" stroke="var(--color-ink)" strokeWidth="6" />
      <path d="M18 40a22 22 0 0144 0" stroke="var(--roof)" strokeWidth="4" opacity=".7" />
      <rect x="5" y="42" width="18" height="32" rx="8" fill="var(--roof)" />
      <rect x="57" y="42" width="18" height="32" rx="8" fill="var(--roof)" />
      <rect x="19" y="45" width="7" height="26" rx="3.5" fill="var(--color-ink)" />
      <rect x="54" y="45" width="7" height="26" rx="3.5" fill="var(--color-ink)" />
    </svg>
  )
}

/** Things that only fill the empty end of a tier. */
const ORNAMENTS = [
  // A plant in a pot.
  <>
    <path
      d="M40 56C38 36 24 30 12 32c2 14 14 22 28 24zM40 56c0-24 10-34 26-36 2 18-8 32-26 36zM40 56C34 38 36 20 42 8c10 12 10 32-2 48z"
      fill="var(--tree)"
    />
    <path d="M22 56h36l-5 32H27z" fill="#c9b79c" />
    <path d="M19 52h42v9H19z" fill="#b5a184" />
  </>,
  // Two books that lie down, and a cup.
  <>
    <path d="M58 46h6a7 7 0 010 14h-6" fill="none" stroke="#8fa9ad" strokeWidth="4" />
    <path d="M28 40h31v18a8 8 0 01-8 8H36a8 8 0 01-8-8z" fill="#8fa9ad" />
    <path d="M10 66h62v11H10z" fill="#9db8a4" />
    <path d="M4 77h70v11H4z" fill="#c99a92" />
    <path d="M18 66v11M62 66v11M13 77v11M64 77v11" stroke="#f7efdd" strokeWidth="2.5" />
  </>,
  // A globe.
  <>
    <path d="M40 74v10M24 87h32" stroke="#8a6a45" strokeWidth="6" strokeLinecap="round" />
    <path d="M58 20a29 29 0 01-36 46" fill="none" stroke="#c9a968" strokeWidth="4" />
    <circle cx="38" cy="42" r="24" fill="#8fa9ad" />
    <path
      d="M24 30c8-8 16-6 18 0s-8 6-8 12-8 4-12-2c0-4 0-7 2-10zM44 44c6-4 14 0 14 4-2 8-8 12-12 12-4-4-6-12-2-16z"
      fill="#d9cdb0"
    />
  </>,
]
/** The wood of a tier: the ground for the companion. */
export function Plank({ name }: { name: string }) {
  return <li aria-hidden="true" className="plank" data-perch={name} />
}

export function Ornament({ kind }: { kind: number }) {
  return (
    <li aria-hidden="true" className="shelf-item shelf-ornament">
      <svg viewBox="0 0 80 90">{ORNAMENTS[kind % ORNAMENTS.length]}</svg>
    </li>
  )
}
