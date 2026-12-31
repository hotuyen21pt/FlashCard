import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Card, Deck } from '../lib/api'
import { returnBook } from '../lib/books'
import { feedback } from '../lib/feedback'
import { deckName } from '../lib/format'
import { playScene } from '../lib/scene'
import { bindingOf, BookMark, sizeOf, SpineFace } from './Shelf'

// After a session the cards fly back into their book. It gets thicker with each one,
// closes, and stands on a shelf again. Then the result can be seen.
const MOST_CARDS = 6
const CARD_MS = 420
const CARD_GAP_MS = 85
const CLOSE_MS = 380
const TURN_MS = 460
const REST_MS = 220
const FADE_MS = 220
/** How much of its size the book keeps on the shelf. */
const SMALL = 0.62
const PLANK = 14

export function ClosingBook({ deck, cards }: { deck: Deck; cards: Card[] }) {
  const [over, setOver] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches || cards.length === 0,
  )
  return over ? null : <Closing deck={deck} cards={cards} onOver={() => setOver(true)} />
}

function Closing(props: { deck: Deck; cards: Card[]; onOver(): void }) {
  const { deck } = props
  const [cards] = useState(() => props.cards.slice(-MOST_CARDS))
  const layer = useRef<HTMLDivElement>(null)
  const book = useRef<HTMLDivElement>(null)
  const plank = useRef<HTMLDivElement>(null)

  // Open, it is twice as wide as closed.
  const [{ width, height, middle }] = useState(() => {
    const height = Math.min(innerHeight * 0.42, innerWidth * 0.6, 340)
    return { height, width: height * 0.72, middle: innerHeight * 0.45 }
  })
  const { thick, tall } = sizeOf(deck)
  const grow = height / tall

  useLayoutEffect(() => {
    returnBook(deck.id)
    return playScene(async ({ animate, live }) => {
      const at = (x: number, y: number, size: number, turn: number) =>
        `translate(${x}px, ${y - height / 2}px) scale(${size}) perspective(1600px) rotateY(${turn}deg)`
      const open = at(innerWidth / 2, middle, 1, 0)
      const closed = at((innerWidth - width) / 2, middle, 1, 0)
      const all = (selector: string) => [...layer.current!.querySelectorAll(selector)]
      const cover = all('.book-leaf')[0]
      const sheets = all('.closing-sheet')

      // Not the book itself: a fading element is flat, and its spine would be lost.
      book.current!.style.transform = open
      void animate(layer.current!, [{ opacity: 0 }, { opacity: 1 }], 160)
      await Promise.all(
        all('.closing-card').map(async (card, i) => {
          const aside = i - (cards.length - 1) / 2
          const to = (x: number, y: number, size: number, turn: number) =>
            `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${size})`
          const page = innerWidth / 2 + width / 2
          await animate(
            card,
            [
              {
                opacity: 0,
                transform: to(innerWidth / 2 + aside * 46, innerHeight, 1.5, aside * 9),
              },
              {
                opacity: 1,
                transform: to(page + aside * 30, middle - height * 0.72, 1.2, aside * 7),
                offset: 0.55,
              },
              { opacity: 1, transform: to(page, middle, 0.95, 0), offset: 0.92 },
              { opacity: 0, transform: to(page, middle, 0.95, 0) },
            ],
            CARD_MS,
            80 + i * CARD_GAP_MS,
          )
          await animate(sheets[i], [{ opacity: 0 }, { opacity: 1 }], 60)
        }),
      )
      if (!live()) return

      feedback.flip()
      await Promise.all([
        animate(book.current!, [{ transform: open }, { transform: closed }], CLOSE_MS),
        animate(
          cover,
          [{ transform: 'rotateY(-180deg)' }, { transform: 'rotateY(0deg)' }],
          CLOSE_MS,
        ),
      ])
      if (!live()) return

      // Seen from the side the spine lies to the left of the book's own edge.
      const right = innerWidth / 2 + (thick * grow * SMALL) / 2
      const foot = middle + (height * SMALL) / 2
      const shelf = (y: number) => `translate(-50%, ${foot + y}px)`
      await Promise.all([
        animate(
          book.current!,
          [
            { transform: closed },
            { transform: at(right, middle - 16, SMALL, 90), offset: 0.75 },
            { transform: at(right, middle, SMALL, 90) },
          ],
          TURN_MS,
        ),
        animate(
          plank.current!,
          [
            { opacity: 0, transform: shelf(40) },
            { opacity: 1, transform: shelf(0) },
          ],
          TURN_MS * 0.7,
        ),
      ])
      await animate(layer.current!, [{ opacity: 1 }, { opacity: 0 }], FADE_MS, REST_MS)
      if (live()) props.onOver()
    })
    // It plays once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      ref={layer}
      aria-hidden="true"
      className="flight closing"
      style={{ '--size': 1 } as CSSProperties}
    >
      <div ref={plank} className="closing-plank" style={{ height: PLANK }} />
      <div ref={book} className="flying-book" style={{ width, height }}>
        <div
          className="binding book-back"
          style={{ transform: `translateZ(${-thick * grow}px)` }}
        />
        <div
          className="book-side"
          style={{ width: thick, height: tall, transform: `rotateY(-90deg) scale(${grow})` }}
        >
          <SpineFace deck={deck} />
        </div>
        {/* One more for each card, so that the edge of the pages grows. */}
        {cards.map((card, i) => (
          <div
            key={card.id}
            className="book-sheet closing-sheet"
            style={{
              transform: `translate3d(${(i + 1) * 2.5}px, ${(i + 1) * 1.5}px, ${-3 - i}px)`,
            }}
          />
        ))}
        <div className="book-sheet" style={{ transform: 'translateZ(-2px)' }} />
        <div className="book-leaf" style={{ transform: 'rotateY(-180deg)' }}>
          <div className="binding book-cover" data-binding={bindingOf(deck)}>
            <span className="book-cover-label">
              <span className="font-display text-lg font-bold leading-tight">{deckName(deck)}</span>
              <span className="text-sm">{deck.card_count} thẻ</span>
            </span>
            <BookMark deck={deck} />
          </div>
          <div className="book-sheet book-endpaper" />
        </div>
      </div>
      {cards.map((card) => (
        <div key={card.id} className="closing-card" style={{ width: width * 0.8 }}>
          <span className="line-clamp-2">{card.front}</span>
        </div>
      ))}
    </div>
  )
}
