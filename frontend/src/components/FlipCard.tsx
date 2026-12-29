import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Card, DeckFields } from '../lib/api'

const SWIPE_DISTANCE = 70
const TAP_SLOP = 8
const LEAVE_MS = 160

interface Props {
  card: Card
  deck: DeckFields
  flipped: boolean
  canGoBack: boolean
  onFlip(): void
  onNext(): void
  onPrevious(): void
}

/** Tap to flip, swipe left for the next card, swipe right for the previous one. */
export function FlipCard(props: Props) {
  const { card, deck, flipped } = props
  const start = useRef<{ x: number; y: number } | null>(null)
  const moved = useRef(false)
  const [offset, setOffset] = useState(0)
  const [phase, setPhase] = useState<'rest' | 'drag' | 'leave'>('rest')

  function down(event: PointerEvent) {
    if (event.button !== 0 || phase === 'leave') return
    start.current = { x: event.clientX, y: event.clientY }
    moved.current = false
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!start.current) return
    const dx = event.clientX - start.current.x
    const dy = event.clientY - start.current.y
    if (!moved.current) {
      if (Math.hypot(dx, dy) < TAP_SLOP) return
      moved.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setPhase('drag')
    }
    setOffset(dx)
  }

  function up() {
    if (!start.current) return
    start.current = null
    if (!moved.current) return
    const forward = offset < 0
    if (Math.abs(offset) < SWIPE_DISTANCE || (!forward && !props.canGoBack)) {
      cancel()
      return
    }
    setPhase('leave')
    setOffset(Math.sign(offset) * window.innerWidth)
    setTimeout(forward ? props.onNext : props.onPrevious, LEAVE_MS)
  }

  function cancel() {
    start.current = null
    setPhase('rest')
    setOffset(0)
  }

  function click() {
    // A click also follows a drag; only a real tap flips the card.
    if (!moved.current) props.onFlip()
    moved.current = false
  }

  function keyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      props.onFlip()
    }
  }

  return (
    <div className="card-in h-full w-full">
      <div
        role="button"
        tabIndex={0}
        aria-label={`${flipped ? 'Mặt sau' : 'Mặt trước'}: ${flipped ? card.back : card.front}. Bấm để lật.`}
        className="h-full w-full cursor-pointer touch-pan-y select-none rounded-xl"
        style={{
          perspective: '1400px',
          transform: `translateX(${offset}px) rotate(${Math.max(-12, Math.min(12, offset / 25))}deg)`,
          transition: phase === 'drag' ? 'none' : `transform ${LEAVE_MS}ms ease-out`,
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onClick={click}
        onKeyDown={keyDown}
      >
        <div className="flipper" style={{ transform: `rotateY(${flipped ? 180 : 0}deg)` }}>
          <Face label="Mặt trước" text={card.front} lang={deck.front_lang} hidden={flipped} />
          <Face label="Mặt sau" text={card.back} lang={deck.back_lang} hidden={!flipped} turned />
        </div>
      </div>
    </div>
  )
}

function Face(props: { label: string; text: string; lang: string; hidden: boolean; turned?: boolean }) {
  const size = props.text.length > 160 ? 'text-lg' : props.text.length > 50 ? 'text-2xl' : 'text-4xl'
  return (
    <div
      className="face sheet"
      aria-hidden={props.hidden}
      style={{ transform: props.turned ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
    >
      <p className="border-b-2 border-red px-5 py-3 text-sm text-muted">{props.label}</p>
      {/* A scroll container does not inherit touch-action from the card. */}
      <div className="face-lines flex flex-1 touch-pan-y overflow-y-auto p-6">
        <p
          lang={props.lang}
          className={`m-auto touch-pan-y whitespace-pre-wrap text-center font-semibold leading-snug [overflow-wrap:anywhere] ${size}`}
        >
          {props.text}
        </p>
      </div>
    </div>
  )
}
