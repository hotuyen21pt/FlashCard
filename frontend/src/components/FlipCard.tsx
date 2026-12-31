import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import type { Card, DeckFields, Rating } from '../lib/api'
import { accent } from '../lib/accent'
import { entryFor, isAbout, type WordEntry } from '../lib/dictionary'
import { RATINGS } from '../lib/ratings'
import { Sounds, WordDetails } from './WordDetails'

export type Exit = 'next' | 'previous' | Rating

const SWIPE_DISTANCE = 70
/** A quick flick counts from a shorter distance. Speed in pixels per millisecond. */
const FLICK_DISTANCE = 40
const FLICK_SPEED = 0.3
const TAP_SLOP = 8
const MAX_TILT = 12
/** How many cards show under this one, and how far apart they lie. */
const PILE = 3
const PILE_STEP = 9
/** The pile has moved up when the card is pulled this far. */
const PULL_DISTANCE = 220
/** Time for the stamp to land before a rated card leaves. */
const STAMP_MS = 200
const LEAVE_MS = 200

export const exitTime = (exit: Exit) =>
  exit === 'next' || exit === 'previous' ? LEAVE_MS : STAMP_MS + LEAVE_MS

/** Cards in a pile never lie quite straight; the one on top does. */
function leanOf(place: number) {
  const turns = [0, 1.1, -1.2, 0.8, 0]
  const from = Math.min(Math.floor(place), turns.length - 2)
  return turns[from] + (turns[from + 1] - turns[from]) * (place - from)
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function exitStyle(exit: Exit): CSSProperties {
  const delay = exitTime(exit) - LEAVE_MS
  const transition = `transform ${LEAVE_MS}ms ${delay}ms ease-in, opacity ${LEAVE_MS}ms ${delay}ms ease-in`
  if (exit === 'again') {
    // Forgotten cards go to the bottom of the pile, not away.
    return { transition, transform: 'translateY(45%) scale(0.75)', opacity: 0 }
  }
  const side = exit === 'previous' ? 1 : -1
  return { transition, transform: `translateX(${side * 110}vw) rotate(${side * 16}deg)` }
}

interface Props {
  card: Card
  deck: DeckFields
  flipped: boolean
  exit: Exit | null
  /** The fronts of the cards under this one, from the top. */
  next: string[]
  cameBack: boolean
  canGoBack: boolean
  onFlip(): void
  onNext(): void
  onPrevious(): void
}

/** Tap to flip, swipe left for the next card, swipe right for the previous one. */
export function FlipCard(props: Props) {
  const { card, deck, flipped, exit } = props
  const start = useRef<{ x: number; y: number } | null>(null)
  const moved = useRef(false)
  const last = useRef({ x: 0, at: 0, speed: 0 })
  const tilt = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)

  // Lift the card off the pile while it turns.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (still()) return
    tilt.current?.parentElement?.animate(
      [{ scale: 1 }, { scale: 1.06, translate: '0 -10px' }, { scale: 1 }],
      { duration: 520, easing: 'ease-in-out' },
    )
  }, [flipped])

  function lean(event: PointerEvent<HTMLDivElement>) {
    const el = tilt.current
    if (!el || still()) return
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    el.dataset.hover = ''
    el.style.setProperty('--ry', `${(x - 0.5) * 2 * MAX_TILT}deg`)
    el.style.setProperty('--rx', `${(0.5 - y) * 2 * MAX_TILT}deg`)
    // The back face is mirrored, so its light source is too.
    el.style.setProperty('--gx', `${(flipped ? 1 - x : x) * 100}%`)
    el.style.setProperty('--gy', `${y * 100}%`)
  }

  function straighten() {
    const el = tilt.current
    if (!el) return
    delete el.dataset.hover
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--rx', '0deg')
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || exit) return
    start.current = { x: event.clientX, y: event.clientY }
    last.current = { x: event.clientX, at: event.timeStamp, speed: 0 }
    moved.current = false
    // A finger has no hover, so the card leans towards where it is pressed.
    if (event.pointerType !== 'mouse') lean(event)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) {
      if (event.pointerType === 'mouse') lean(event)
      return
    }
    const dx = event.clientX - start.current.x
    const dy = event.clientY - start.current.y
    if (!moved.current) {
      if (Math.hypot(dx, dy) < TAP_SLOP) return
      moved.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
    }
    lean(event)
    const { x, at, speed } = last.current
    const time = event.timeStamp - at
    if (time > 0) {
      // Averaged, because single steps are uneven.
      const now = (event.clientX - x) / time
      last.current = { x: event.clientX, at: event.timeStamp, speed: speed * 0.4 + now * 0.6 }
    }
    setOffset(dx)
  }

  function up(event: PointerEvent) {
    if (!start.current) return
    const wasDrag = moved.current
    // Not from the state: after a fast swipe the last move may not be drawn yet.
    const distance = last.current.x - start.current.x
    // A finger that stopped before letting go is not flicking.
    const speed = event.timeStamp - last.current.at < 80 ? last.current.speed : 0
    const swiped = (side: 1 | -1) =>
      distance * side >= SWIPE_DISTANCE ||
      (distance * side >= FLICK_DISTANCE && speed * side >= FLICK_SPEED)
    cancel()
    if (!wasDrag) return
    if (swiped(-1)) props.onNext()
    if (swiped(1) && props.canGoBack) props.onPrevious()
  }

  function cancel() {
    straighten()
    start.current = null
    setDragging(false)
    setOffset(0)
  }

  function click() {
    // A click also follows a drag; only a real tap flips the card.
    if (!moved.current && !exit) props.onFlip()
    moved.current = false
  }

  function keyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!exit) props.onFlip()
    }
  }

  const entry = entryFor(card.entry, card)
  const wordLang = isAbout(entry, card.front) ? deck.front_lang : deck.back_lang
  const rating = RATINGS.find((r) => r.value === exit)
  // While this card is pulled away or leaves, the pile moves up to take its place.
  const pulled = Math.min(1, Math.max(0, -offset / PULL_DISTANCE))
  const advance = exit ? (exit === 'previous' ? 0 : 1) : pulled

  return (
    <div className="relative h-full w-full">
      {/* One more than shows: it fades in at the bottom when the pile moves up. */}
      {props.next
        .slice(0, PILE + 1)
        .map((text, i) => {
          const place = i + 1 - advance
          const time = exit ? exitTime(exit) : 250
          return (
            <div
              key={i}
              aria-hidden="true"
              className="pile absolute inset-0 origin-bottom"
              style={{
                transform: `translateY(${place * PILE_STEP}px) scale(${1 - place * 0.045}) rotate(${leanOf(place)}deg)`,
                opacity: place > PILE ? 0 : 1,
                transition: dragging
                  ? 'none'
                  : `transform ${time}ms var(--ease-settle), opacity ${time}ms`,
              }}
            >
              <Face label="Mặt trước" text={i === 0 ? text : ''} lang={deck.front_lang} hidden />
            </div>
          )
        })
        .reverse()}

      <div className={`relative h-full w-full ${props.cameBack ? 'animate-from-left' : ''}`}>
        <div
          role="button"
          tabIndex={0}
          aria-label={`${flipped ? 'Mặt sau' : 'Mặt trước'}: ${flipped ? card.back : card.front}. Bấm để lật.`}
          className="h-full w-full cursor-pointer touch-pan-y select-none rounded-2xl"
          style={{
            perspective: '1300px',
            ...(exit
              ? exitStyle(exit)
              : {
                  transform: `translateX(${offset}px) rotate(${Math.max(-14, Math.min(14, offset / 22))}deg)`,
                  transition: dragging ? 'none' : 'transform 0.35s var(--ease-spring)',
                }),
          }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          onPointerLeave={straighten}
          onClick={click}
          onKeyDown={keyDown}
        >
          <div ref={tilt} className="tilt">
            <div className="flipper" style={{ transform: `rotateY(${flipped ? 180 : 0}deg)` }}>
              <Face
                label="Mặt trước"
                text={card.front}
                lang={deck.front_lang}
                hidden={flipped}
                entry={entry}
              />
              <Face
                label="Mặt sau"
                text={card.back}
                lang={deck.back_lang}
                hidden={!flipped}
                isBack
                entry={entry}
                detailsLang={wordLang}
              />
            </div>
          </div>
          {rating && (
            <span
              className="stamp border-accent-line font-display text-accent-line"
              style={accent(rating.color)}
            >
              {rating.label}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function Face(props: {
  label: string
  text: string
  lang: string
  hidden: boolean
  isBack?: boolean
  entry?: WordEntry | null
  /** Only the side with the answer explains the word: on the other it would give it away. */
  detailsLang?: string
}) {
  const { entry, detailsLang } = props
  const isWord = isAbout(entry, props.text)
  const details = entry && detailsLang ? entry : null
  const size = details
    ? props.text.length > 60
      ? 'text-xl'
      : 'text-3xl'
    : props.text.length > 160
      ? 'text-lg'
      : props.text.length > 50
        ? 'text-2xl'
        : props.text.length > 14
          ? 'text-4xl'
          : 'text-5xl sm:text-6xl'
  return (
    <div
      className={`face ${props.isBack ? 'bg-accent-soft' : 'bg-paper'}`}
      aria-hidden={props.hidden}
      style={{ transform: props.isBack ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
    >
      <p
        className={`border-b-2 border-accent px-5 py-3 text-sm font-semibold text-on-fill ${props.isBack ? 'bg-fill-deep' : 'bg-fill'}`}
      >
        {props.label}
      </p>
      <div className="relative min-h-0 flex-1">
        {/* Lines behind small text make it hard to read. */}
        {!details && <div className="face-lines" />}
        {/* A scroll container does not inherit touch-action from the card. */}
        <div className="relative flex h-full touch-pan-y overflow-y-auto p-6">
          <div className={`m-auto touch-pan-y ${details ? 'w-full' : ''}`}>
            {isWord && entry.senses[0]?.kind && !details && (
              <p className="mb-2 text-center text-sm italic text-muted">{entry.senses[0].kind}</p>
            )}
            <p
              lang={props.lang}
              className={`animate-ink whitespace-pre-wrap text-center font-display font-bold leading-tight [overflow-wrap:anywhere] ${size}`}
            >
              {props.text}
            </p>
            {isWord && <Sounds entry={entry} className="mt-3 justify-center text-lg" />}
            {details && (
              <div className="mt-4 text-left">
                <WordDetails entry={details} lang={detailsLang!} />
                <p className="text-xs text-muted">Nguồn: Wiktionary (CC BY-SA)</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="glare" />
    </div>
  )
}
