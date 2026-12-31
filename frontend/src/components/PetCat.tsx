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
  OWN_SHELF,
  pageKind,
  PERCHES,
  readSpot,
  saveSpot,
  useTold,
  type Mood,
  type Spot,
} from '../lib/cat'
import { feedback } from '../lib/feedback'
import { useLook } from '../lib/look'
import type { Animal as Kind } from '../lib/pets'
import { useWears } from '../lib/wears'
import { Animal } from './Animal'

const WIDTH = 56
const HEIGHT = 44
const TAP_SLOP = 6
const PET_MS = 1600
const REST_MS = 45_000
const STEP = 0.12
/** A perch a little above the feet still counts: nobody aims exactly. */
const REACH = 26
/** From anywhere in the bookcase the next plank is within this. */
const MAX_FALL = 280
/** With no plank below, it falls only a little and gets a small shelf of its own. */
const OWN_FALL = 36
/** Or it lands on the edge of the screen, when that is this close. */
const FLOOR_REACH = 90
/** Here it stays where it was on the screen when the page opened. */
const STUDY = pageKind('/decks/00000000-0000-0000-0000-000000000000/study')

interface Place {
  x: number
  y: number
  /** On the floor it stays at the bottom of the screen; elsewhere it scrolls with the page. */
  fixed: boolean
  ownShelf?: boolean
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
    if (perch === OWN_SHELF) {
      return { x: at * room, y: y * (innerHeight - HEIGHT), fixed: true, ownShelf: true }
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
  const wears = useWears()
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
    if (chosen && (found || chosen.perch === FLOOR || chosen.perch === OWN_SHELF)) {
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

  // Where it is on the screen. Not measured when the page changes: by then the new page
  // is there, and may have scrolled.
  const last = useRef({ page, place, scrollX, scrollY })
  useEffect(() => {
    const scrolled = () => Object.assign(last.current, { scrollX, scrollY })
    window.addEventListener('scroll', scrolled, { passive: true })
    return () => window.removeEventListener('scroll', scrolled)
  }, [])

  // Before the paint, so that a page change carries the cat along.
  useLayoutEffect(() => {
    const before = last.current
    if (page === STUDY && before.page !== page && before.place) {
      const { x, y, fixed } = before.place
      const across = (fixed ? x : x - before.scrollX) / (innerWidth - WIDTH)
      const down = (fixed ? y : y - before.scrollY) / (innerHeight - HEIGHT)
      saveSpot(page, { perch: OWN_SHELF, at: clamp(across, 0, 1), y: clamp(down, 0, 1) })
    }
    last.current = { ...before, page, scrollX, scrollY }
    settle()
  }, [settle, page])
  useLayoutEffect(() => {
    last.current.place = place
  }, [place])
  useEffect(() => {
    // The page grows when its content arrives, and the perch moves with it.
    const watcher = new ResizeObserver(settle)
    watcher.observe(document.getElementById('root')!)
    window.addEventListener('resize', settle)
    window.addEventListener(PERCHES, settle)
    // A perch that slid into place is only now where it stays.
    document.addEventListener('animationend', settle)
    return () => {
      watcher.disconnect()
      window.removeEventListener('resize', settle)
      window.removeEventListener(PERCHES, settle)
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
    // Or the space bar would stroke it instead of turning the card.
    body.current?.blur()
    if (moved.current) drop()
  }

  /** It falls onto a perch or the edge of the screen just below, or else onto its own shelf. */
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
    else if (box.bottom + FLOOR_REACH >= innerHeight) put({ perch: FLOOR, at })
    else {
      const y = (box.top + OWN_FALL) / (innerHeight - HEIGHT)
      put({ perch: OWN_SHELF, at, y: clamp(y, 0, 1) })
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
    const all = perches()
      .map((el) => ({ name: el.dataset.perch!, top: el.getBoundingClientRect().top }))
      .sort((a, b) => a.top - b.top)
    const names = [...all.map(({ name }) => name), FLOOR]
    const from = names.indexOf(now.perch)
    const feet = body.current!.getBoundingClientRect().bottom
    // On its own shelf or the floor, the next one is the nearest above or below.
    const above = all.filter(({ top }) => top < feet - 2).length
    const next =
      now.perch === FLOOR || from < 0
        ? jump! < 0
          ? above - 1
          : from < 0
            ? above
            : from
        : from + jump!
    put({ ...now, perch: names[clamp(next, 0, names.length - 1)] })
    requestAnimationFrame(() => body.current?.scrollIntoView({ block: 'nearest' }))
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
      {mood === 'waiting' && <span className="pet-says">Lâu rồi chưa ôn</span>}
      {place.ownShelf && !held && <span aria-hidden="true" className="own-shelf" />}
      <Animal
        key={`${told.key}-${petted}-${mood}`}
        kind={kind}
        mood={mood}
        wears={wears}
        className="relative h-11 w-14"
      />
    </button>
  )
}
