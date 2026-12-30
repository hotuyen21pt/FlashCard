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
import { RATINGS } from '../lib/ratings'

export type Exit = 'next' | 'previous' | Rating

const SWIPE_DISTANCE = 70
/** A quick flick counts from a shorter distance. Speed in pixels per millisecond. */
const FLICK_DISTANCE = 40
const FLICK_SPEED = 0.3
const TAP_SLOP = 8
const MAX_TILT = 9
/** Time for the stamp to land before a rated card leaves. */
const STAMP_MS = 200
const LEAVE_MS = 200

export const exitTime = (exit: Exit) =>
  exit === 'next' || exit === 'previous' ? LEAVE_MS : STAMP_MS + LEAVE_MS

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
  /** How many cards are still under this one. */
  remaining: number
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
    if (!el || event.pointerType !== 'mouse' || still()) return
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

  function down(event: PointerEvent) {
    if (event.button !== 0 || exit) return
    start.current = { x: event.clientX, y: event.clientY }
    last.current = { x: event.clientX, at: event.timeStamp, speed: 0 }
    moved.current = false
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) {
      lean(event)
      return
    }
    const dx = event.clientX - start.current.x
    const dy = event.clientY - start.current.y
    if (!moved.current) {
      if (Math.hypot(dx, dy) < TAP_SLOP) return
      moved.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
      straighten()
    }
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

  const rating = RATINGS.find((r) => r.value === exit)
  // While this card leaves, the pile moves up one place to meet the next one.
  const advance = exit && exit !== 'previous' ? 1 : 0

  return (
    <div className="relative h-full w-full">
      {[2, 1].map(
        (depth) =>
          depth <= props.remaining && (
            <div
              key={depth}
              aria-hidden="true"
              className="absolute inset-0 origin-bottom rounded-2xl border border-line bg-paper"
              style={{
                transform: `translateY(${(depth - advance) * 12}px) scale(${1 - (depth - advance) * 0.05}) rotate(${(depth - advance) * (depth === 1 ? 1.2 : -0.9)}deg)`,
                transition: exit ? `transform ${exitTime(exit)}ms var(--ease-settle)` : undefined,
              }}
            />
          ),
      )}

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
              <Face label="Mặt trước" text={card.front} lang={deck.front_lang} hidden={flipped} />
              <Face
                label="Mặt sau"
                text={card.back}
                lang={deck.back_lang}
                hidden={!flipped}
                isBack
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
}) {
  const size =
    props.text.length > 160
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
        className={`border-b-2 border-accent px-5 py-3 text-sm font-semibold ${props.isBack ? 'bg-fill-deep text-on-fill' : 'text-ink'}`}
      >
        {props.label}
      </p>
      <div className="relative min-h-0 flex-1">
        <div className="face-lines" />
        {/* A scroll container does not inherit touch-action from the card. */}
        <div className="relative flex h-full touch-pan-y overflow-y-auto p-6">
          <p
            lang={props.lang}
            className={`animate-ink m-auto touch-pan-y whitespace-pre-wrap text-center font-display font-bold leading-tight [overflow-wrap:anywhere] ${size}`}
          >
            {props.text}
          </p>
        </div>
      </div>
      <div className="glare" />
    </div>
  )
}
