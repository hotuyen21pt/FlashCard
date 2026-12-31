import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { useLocation } from 'react-router'
import {
  FLOOR,
  PATCH,
  pageKind,
  readSpot,
  saveSpot,
  useTold,
  type Mood,
  type Spot,
} from '../lib/cat'
import { feedback } from '../lib/feedback'
import { useLook } from '../lib/look'
import type { Animal as Kind } from '../lib/pets'
import { Animal } from './Animal'

const WIDTH = 56
const HEIGHT = 44
const TAP_SLOP = 6
const PET_MS = 1600
const REST_MS = 45_000
const STEP = 0.12
/** A perch a little above the feet still counts: nobody aims exactly. */
const REACH = 26
/** It never falls further than this: with nothing below, it lands on a patch of grass. */
const MAX_FALL = 90
const PATCH_FALL = 36

interface Place {
  x: number
  y: number
  /** On the floor it stays at the bottom of the screen; elsewhere it scrolls with the page. */
  fixed: boolean
  grass?: boolean
  /** Walk there instead of being there at once. */
  walk?: boolean
}

const perches = () => [...document.querySelectorAll<HTMLElement>('[data-perch]')]
const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(n, min), Math.max(min, max))
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** On a narrow perch, such as a book, the cat sits in the middle. */
function placeOn(el: HTMLElement | null, { perch, at, y = 1 }: Spot): Place {
  if (!el) {
    const room = document.documentElement.clientWidth - WIDTH
    if (perch === PATCH) {
      return { x: at * room, y: y * (innerHeight - HEIGHT), fixed: true, grass: true }
    }
    return { x: at * room, y: innerHeight - HEIGHT, fixed: true }
  }
  const box = el.getBoundingClientRect()
  const room = box.width - WIDTH
  const x = box.left + (room > 0 ? at * room : room / 2)
  return { x: x + scrollX, y: box.top + scrollY - HEIGHT + 2, fixed: false }
}

/** The companion on every page. It can be picked up and put down, and stays where it was put. */
export function PetCat() {
  const { cat, animal } = useLook()
  return cat ? <Pet kind={animal} /> : null
}

function Pet({ kind }: { kind: Kind }) {
  const page = pageKind(useLocation().pathname)
  const told = useTold()
  const body = useRef<HTMLButtonElement>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [held, setHeld] = useState(false)
  const [petted, setPetted] = useState(0)
  const [resting, setResting] = useState(false)
  const start = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const spot = useRef<Spot | null>(null)
  const moved = useRef(false)

  const settle = useCallback(() => {
    if (moved.current && start.current) return
    const all = perches()
    const chosen = readSpot(page)
    const found = all.find((el) => el.dataset.perch === chosen?.perch)
    if (chosen && (found || chosen.perch === FLOOR || chosen.perch === PATCH)) {
      spot.current = chosen
      setPlace(placeOn(found ?? null, chosen))
      return
    }
    const home = all.find((el) => el.dataset.perchAt !== undefined)
    spot.current = {
      perch: home?.dataset.perch ?? FLOOR,
      at: told.walk ?? Number(home?.dataset.perchAt ?? 0.92),
    }
    const walk = told.walk !== undefined && home !== undefined
    setPlace({ ...placeOn(home ?? null, spot.current), walk })
  }, [page, told])

  // Before the paint, so that a page change carries the cat along.
  useLayoutEffect(settle, [settle])
  useEffect(() => {
    // The page grows when its content arrives, and the perch moves with it.
    const watcher = new ResizeObserver(settle)
    watcher.observe(document.getElementById('root')!)
    window.addEventListener('resize', settle)
    // A perch that slid into place is only now where it stays.
    document.addEventListener('animationend', settle)
    return () => {
      watcher.disconnect()
      window.removeEventListener('resize', settle)
      document.removeEventListener('animationend', settle)
    }
  }, [settle])

  useEffect(() => {
    if (petted === 0) return
    const timer = setTimeout(() => setPetted(0), PET_MS)
    return () => clearTimeout(timer)
  }, [petted])

  useEffect(() => {
    setResting(false)
    const timer = setTimeout(() => setResting(true), REST_MS)
    return () => clearTimeout(timer)
  }, [told, held, petted, page])

  function down(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return
    const box = event.currentTarget.getBoundingClientRect()
    start.current = {
      x: event.clientX,
      y: event.clientY,
      dx: event.clientX - box.left,
      dy: event.clientY - box.top,
    }
    moved.current = false
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const from = start.current
    if (!from) return
    if (!moved.current) {
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < TAP_SLOP) return
      moved.current = true
      setHeld(true)
    }
    // It swings behind the hand.
    body.current?.style.setProperty('--swing', `${clamp(event.movementX * -2.5, -32, 32)}deg`)
    setPlace({ x: event.clientX - from.dx, y: event.clientY - from.dy, fixed: true })
  }

  function up() {
    if (!start.current) return
    start.current = null
    if (moved.current) drop()
  }

  /** It falls onto a perch or the edge of the screen just below, or else onto its own grass. */
  function drop() {
    setHeld(false)
    const box = body.current!.getBoundingClientRect()
    const middle = box.left + box.width / 2
    const below = perches()
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(
        ({ box: b }) =>
          middle >= b.left &&
          middle <= b.right &&
          b.top >= box.bottom - REACH &&
          b.top <= Math.min(box.bottom + MAX_FALL, innerHeight),
      )
      .sort((a, b) => a.box.top - b.box.top)[0]
    const room = below ? below.box.width - WIDTH : document.documentElement.clientWidth - WIDTH
    const left = box.left - (below?.box.left ?? 0)
    const at = room > 0 ? clamp(left / room, 0, 1) : 0.5
    if (below) put({ perch: below.el.dataset.perch!, at })
    else if (box.bottom + MAX_FALL >= innerHeight) put({ perch: FLOOR, at })
    else {
      const y = (box.top + PATCH_FALL) / (innerHeight - HEIGHT)
      put({ perch: PATCH, at, y: clamp(y, 0, 1) })
    }
    // The jump from the hand to the perch is already done in the layout; this shows it.
    requestAnimationFrame(() => {
      const el = body.current
      if (!el || still()) return
      const now = el.getBoundingClientRect()
      const fall = now.top - box.top
      const time = clamp(Math.sqrt(Math.max(fall, 0)) * 22, 120, 620)
      el.animate(
        [
          { transform: `translate(${box.left - now.left}px, ${-fall}px)`, easing: 'ease-in' },
          { transform: 'none', offset: 0.78 },
          { transform: 'translateY(4px) scale(1.14, 0.8)', offset: 0.88 },
          { transform: 'none' },
        ],
        { duration: time + 180 },
      )
    })
    feedback.pet(kind.voice)
  }

  function put(next: Spot) {
    saveSpot(page, next)
    spot.current = next
    settle()
  }

  function click() {
    // A click also follows a drag; only a real tap is a stroke.
    if (moved.current) {
      moved.current = false
      return
    }
    setPetted((old) => old + 1)
    feedback.pet(kind.voice)
  }

  /** Left and right along the perch, up and down to another one. */
  function keyDown(event: KeyboardEvent) {
    const side = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    const jump = { ArrowUp: -1, ArrowDown: 1 }[event.key]
    if (!side && !jump) return
    // Or the study screen changes the card.
    event.preventDefault()
    event.stopPropagation()
    const now = spot.current ?? { perch: FLOOR, at: 0.5 }
    if (side) return put({ ...now, at: clamp(now.at + side * STEP, 0, 1) })
    const names = [...perches().map((el) => el.dataset.perch!), FLOOR]
    const from = now.perch === PATCH ? names.length - 1 : names.indexOf(now.perch)
    const next = clamp(from + jump!, 0, names.length - 1)
    put({ ...now, perch: names[next] })
  }

  if (!place) return null
  const mood: Mood = held ? 'held' : petted ? 'happy' : resting ? 'asleep' : told.mood
  return (
    <button
      ref={body}
      type="button"
      className="pet"
      data-held={held || undefined}
      data-walk={place.walk || undefined}
      style={{
        position: place.fixed ? 'fixed' : 'absolute',
        left: 0,
        top: 0,
        translate: `${place.x}px ${place.y}px`,
      }}
      aria-label={`${kind.name}: bấm để vuốt ve, kéo hoặc dùng phím mũi tên để chuyển chỗ`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={click}
      onKeyDown={keyDown}
    >
      {place.grass && !held && (
        <svg aria-hidden="true" viewBox="0 0 80 18" className="pet-grass">
          <path d="M2 10C14 3 66 3 78 10 72 20 8 20 2 10z" fill="var(--hill-near)" />
          <path
            d="M10 8 8 2M15 7l1-6M66 7l-1-6M71 8l3-5"
            stroke="var(--tree)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      )}
      <Animal
        key={`${told.key}-${petted}-${mood}`}
        kind={kind}
        mood={mood}
        className="relative h-11 w-14"
      />
    </button>
  )
}
