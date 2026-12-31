import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { useNavigate } from 'react-router'
import { accentStyle } from '../lib/accent'
import type { Deck } from '../lib/api'
import { feedback } from '../lib/feedback'
import { deckName } from '../lib/format'
import { EASE, playScene } from '../lib/scene'
import { bindingOf, BookMark, SpineFace } from './Shelf'

// A book that was chosen flies off the shelf, turns its cover to the reader and opens.
// Its pages then take the place of the notebook on the page of the deck.
// It is one movement: the page changes while the book is on its way, and the cover starts
// to open before the book has arrived.
const PULL_MS = 130
const FLY_MS = 440
const OPEN_MS = 700
/** The cover waits until the book has nearly turned to the reader. */
const COVER_MS = 150
const LEAF_GAP_MS = 55
const FADE_MS = 190
/** It goes on from a book that is moving, so it must not start slowly. */
const GO_ON = 'cubic-bezier(0.3, 0.35, 0.2, 1)'
const SHEETS = 3
/** The cover lies on the sheets, a little apart so that they do not flicker. */
const depth = (leaf: number) => `translateZ(${-leaf / 2}px)`

interface Flight {
  deck: Deck
  /** Where the spine stood, and how large everything on that shelf is. */
  from: DOMRect
  size: string
}
let flight: Flight | null = null
const listeners = new Set<() => void>()
function setFlight(next: Flight | null) {
  flight = next
  listeners.forEach((listener) => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** False when the page should simply change, for people who want no motion. */
export function takeBook(deck: Deck, spine: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (flight) return true
  const size = getComputedStyle(spine).getPropertyValue('--size')
  setFlight({ deck, from: spine.getBoundingClientRect(), size })
  // With the cards that stick out of it.
  spine.parentElement!.style.visibility = 'hidden'
  return true
}

const frame = () => new Promise(requestAnimationFrame)

/** The notebook of the new page, once it is there. */
async function findNotebook() {
  for (let i = 0; i < 20; i++) {
    await frame()
    const found = document.querySelector<HTMLElement>('.notebook')
    if (found) return found
  }
  return null
}

export function OpeningBook() {
  const now = useSyncExternalStore(subscribe, () => flight)
  return now && <FlyingBook key={now.deck.id} {...now} />
}

function FlyingBook({ deck, from, size }: Flight) {
  const navigate = useNavigate()
  const layer = useRef<HTMLDivElement>(null)
  /** Where the book is, and which way it faces. They move on their own. */
  const place = useRef<HTMLDivElement>(null)
  const book = useRef<HTMLDivElement>(null)

  // The closed book in the middle of the screen.
  const height = Math.min(innerHeight * 0.6, innerWidth * 1.05, 460)
  const width = height * 0.72
  const grow = height / from.height
  const thick = from.width * grow

  useLayoutEffect(() => {
    const root = document.documentElement
    const stop = playScene(async ({ animate, live }) => {
      const at = (x: number, y: number, sx: number, sy: number) =>
        `translate(${x}px, ${y - height / 2}px) scale(${sx}, ${sy}) perspective(1600px)`
      const middle = from.top + from.height / 2
      const pulled = 1.07 / grow
      const pull = PULL_MS / FLY_MS
      root.dataset.leaving = ''
      const flown = Promise.all([
        animate(
          place.current!,
          [
            { transform: at(from.right, middle, 1 / grow, 1 / grow), easing: 'ease-out' },
            { transform: at(from.right, middle - 22, pulled, pulled), offset: pull, easing: EASE },
            { transform: at((innerWidth - width) / 2, innerHeight / 2, 1, 1) },
          ],
          FLY_MS,
          0,
          'linear',
        ),
        animate(
          book.current!,
          [
            { transform: 'rotateY(90deg)' },
            { transform: 'rotateY(90deg)', offset: pull, easing: EASE },
            { transform: 'rotateY(0deg)' },
          ],
          FLY_MS,
          0,
          'linear',
        ),
      ])
      flown.catch(() => {})
      await animate(layer.current!, [{ opacity: 1 }, { opacity: 1 }], PULL_MS)
      if (!live()) return
      root.dataset.opening = ''
      delete root.dataset.leaving
      void navigate(`/decks/${deck.id}`)
      const notebook = await findNotebook()
      if (!live()) return
      if (notebook) {
        const box = notebook.getBoundingClientRect()
        const page = notebook.querySelector('.notebook-page')!.getBoundingClientRect()
        // On phones there is one page, and the cover opens off the screen.
        const fold = page.right < box.right - 8 ? page.right : box.left
        const right = box.right - fold
        const left = fold - box.left || right
        const bottom = Math.min(box.bottom, innerHeight + 24)
        const leaves = [...book.current!.querySelectorAll('.book-leaf')]
        const now = new DOMMatrix(getComputedStyle(place.current!).transform)
        void animate(
          place.current!,
          [
            { transform: at(now.m41, now.m42 + height / 2, now.m11, now.m22) },
            {
              transform: at(
                fold,
                (box.top + bottom) / 2,
                right / width,
                (bottom - box.top) / height,
              ),
            },
          ],
          OPEN_MS,
          0,
          GO_ON,
        ).catch(() => {})
        feedback.flip()
        leaves.forEach((leaf, i) => {
          const delay = COVER_MS + i * LEAF_GAP_MS
          void animate(
            leaf,
            [
              // What lies on top on the right lies at the bottom on the left.
              { transform: `${depth(i)} rotateY(0deg) scaleX(1)` },
              { transform: `${depth(-i)} rotateY(-180deg) scaleX(${left / right})` },
            ],
            OPEN_MS - COVER_MS - (leaves.length - 1) * LEAF_GAP_MS,
            delay,
          ).catch(() => {})
        })
        // The last bit of the movement cannot be seen; the page comes through by then.
        await animate(layer.current!, [{ opacity: 1 }, { opacity: 1 }], OPEN_MS - 170)
      } else {
        await flown
      }
      if (!live()) return
      delete root.dataset.opening
      await animate(layer.current!, [{ opacity: 1 }, { opacity: 0 }], FADE_MS, 0, 'linear')
      if (live()) setFlight(null)
    })

    return () => {
      delete root.dataset.leaving
      delete root.dataset.opening
      stop()
    }
    // One run for each flight; the key makes a new one for the next book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      ref={layer}
      aria-hidden="true"
      className="flight"
      style={{ ...accentStyle(deck), '--size': size } as CSSProperties}
    >
      <div ref={place} className="flying-place" style={{ width, height }}>
        <div ref={book} className="flying-book" style={{ width, height }}>
          <div className="binding book-back" style={{ transform: `translateZ(${-thick}px)` }} />
          <div
            className="book-side"
            style={{
              width: from.width,
              height: from.height,
              transform: `rotateY(-90deg) scale(${grow})`,
            }}
          >
            <SpineFace deck={deck} />
          </div>
          <div className="book-sheet" style={{ transform: `translateZ(${-SHEETS}px)` }} />
          <div className="book-leaf">
            <div className="binding book-cover" data-binding={bindingOf(deck)}>
              <span className="book-cover-label">
                <span className="font-display text-2xl font-bold leading-tight">
                  {deckName(deck)}
                </span>
                <span className="text-sm">{deck.card_count} thẻ</span>
              </span>
              <BookMark deck={deck} />
            </div>
            <div className="book-sheet book-endpaper" />
          </div>
          {Array.from({ length: SHEETS }, (_, i) => (
            <div key={i} className="book-leaf book-sheet" style={{ transform: depth(i + 1) }} />
          ))}
        </div>
      </div>
    </div>
  )
}
