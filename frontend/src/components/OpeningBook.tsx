import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { useNavigate } from 'react-router'
import { accentStyle } from '../lib/accent'
import type { Deck } from '../lib/api'
import { feedback } from '../lib/feedback'
import { deckName } from '../lib/format'
import { bindingOf, BookMark, SpineFace } from './Shelf'

// A book that was chosen flies off the shelf, turns its cover to the reader and opens.
// Its pages then take the place of the notebook on the page of the deck.
const FLY_MS = 380
const OPEN_MS = 480
const FADE_MS = 140
const SHEETS = 3
const EASE = 'cubic-bezier(0.45, 0.2, 0.2, 1)'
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
  const book = useRef<HTMLDivElement>(null)

  // The closed book in the middle of the screen.
  const height = Math.min(innerHeight * 0.6, innerWidth * 1.05, 460)
  const width = height * 0.72
  const grow = height / from.height
  const thick = from.width * grow

  useLayoutEffect(() => {
    const root = document.documentElement
    const running: Animation[] = []
    let live = true
    let hurry = false

    function animate(el: Element, frames: Keyframe[], duration: number, delay = 0) {
      const animation = el.animate(frames, { duration, delay, easing: EASE, fill: 'both' })
      running.push(animation)
      if (hurry) animation.finish()
      return animation.finished
    }
    // Someone who goes on does not have to wait.
    function skip(event: Event) {
      if (event instanceof KeyboardEvent && event.repeat) return
      hurry = true
      running.forEach((animation) => animation.finish())
    }

    async function run() {
      // Front of the book at depth 0, so that the open pages lie flat on the screen.
      const at = (x: number, y: number, sx: number, sy: number, turn: number) =>
        `translate(${x}px, ${y - height / 2}px) scale(${sx}, ${sy}) perspective(1600px) rotateY(${turn}deg)`
      const middle = from.top + from.height / 2
      const closed = at((innerWidth - width) / 2, innerHeight / 2, 1, 1, 0)
      const pulled = 1.07 / grow
      await animate(
        book.current!,
        [
          { transform: at(from.right, middle, 1 / grow, 1 / grow, 90) },
          { transform: at(from.right, middle - 22, pulled, pulled, 90), offset: 0.28 },
          { transform: closed },
        ],
        FLY_MS,
      )
      if (!live) return

      root.dataset.opening = ''
      void navigate(`/decks/${deck.id}`)
      const notebook = await findNotebook()
      if (!live) return
      if (notebook) {
        feedback.flip()
        const box = notebook.getBoundingClientRect()
        const page = notebook.querySelector('.notebook-page')!.getBoundingClientRect()
        // On phones there is one page, and the cover opens off the screen.
        const fold = page.right < box.right - 8 ? page.right : box.left
        const right = box.right - fold
        const left = fold - box.left || right
        const bottom = Math.min(box.bottom, innerHeight + 24)
        const open = at(fold, (box.top + bottom) / 2, right / width, (bottom - box.top) / height, 0)
        const leaves = [...book.current!.querySelectorAll('.book-leaf')]
        await Promise.all([
          animate(book.current!, [{ transform: closed }, { transform: open }], OPEN_MS),
          ...leaves.map((leaf, i) =>
            animate(
              leaf,
              [
                // What lies on top on the right lies at the bottom on the left.
                { transform: `${depth(i)} rotateY(0deg) scaleX(1)` },
                { transform: `${depth(-i)} rotateY(-180deg) scaleX(${left / right})` },
              ],
              OPEN_MS - (leaves.length - 1) * 60,
              i * 60,
            ),
          ),
        ])
        if (!live) return
      }
      delete root.dataset.opening
      await animate(layer.current!, [{ opacity: 1 }, { opacity: 0 }], FADE_MS)
      if (live) setFlight(null)
    }

    addEventListener('pointerdown', skip, true)
    addEventListener('keydown', skip, true)
    // A cancelled animation rejects; that only happens when this is taken away.
    run().catch(() => {})
    return () => {
      live = false
      removeEventListener('pointerdown', skip, true)
      removeEventListener('keydown', skip, true)
      delete root.dataset.opening
      running.forEach((animation) => animation.cancel())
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
  )
}
