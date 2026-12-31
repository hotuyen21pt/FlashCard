// Carrying a book to another place on the shelf: with the mouse at once, with a finger after
// a short press, so that a swipe still scrolls the page. Shift and an arrow key do the same.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { feedback } from './feedback'
import { put } from './tiers'

const PRESS_MS = 350
const MOUSE_SLOP = 6
const FINGER_SLOP = 10

interface Options {
  shelf: RefObject<HTMLElement | null>
  /** The books of each tier as they stand now. */
  rows: string[][]
  /** How many fit on one tier. */
  room: number
  enabled: boolean
  /** The bookcase is on the page. */
  ready: boolean
  onDrop(rows: string[][], id: string): void
}

const same = (a: string[][], b: string[][]) => a.join('|') === b.join('|')
const idOf = (el: Element | null) => el?.closest<HTMLElement>('[data-book]')?.dataset.book ?? null

export function useBookDrag({ shelf, rows, room, enabled, ready, onDrop }: Options) {
  /** The tiers while a book is carried. */
  const [held, setHeld] = useState<{ id: string; rows: string[][] } | null>(null)
  const live = useRef({ rows, room, enabled, onDrop })
  const point = useRef({ x: 0, y: 0, dx: 0, dy: 0 })
  useLayoutEffect(() => {
    live.current = { rows, room, enabled, onDrop }
  })

  const itemOf = (id: string) => shelf.current?.querySelector<HTMLElement>(`[data-book="${id}"]`)

  /** The book hangs on the pointer, wherever the layout puts it. */
  function follow(id: string) {
    const item = itemOf(id)
    if (!item) return
    item.style.translate = 'none'
    const box = item.getBoundingClientRect()
    const { x, y, dx, dy } = point.current
    item.style.translate = `${x - dx - box.left}px ${y - dy - box.top}px`
  }
  useLayoutEffect(() => {
    if (held) follow(held.id)
  })

  useEffect(() => {
    const root = shelf.current
    if (!root) return
    let pressed: { id: string; pointer: number; touch: boolean } | null = null
    let carried: { id: string; rows: string[][] } | null = null
    let timer = 0
    let dropped = false

    function lift() {
      const { id } = pressed!
      const box = itemOf(id)?.getBoundingClientRect()
      if (!box) return
      point.current.dx = point.current.x - box.left
      point.current.dy = point.current.y - box.top
      carried = { id, rows: live.current.rows }
      setHeld(carried)
      feedback.flip()
    }

    /** The tier under the pointer, and the book that comes next on it. */
    function placeAt(id: string): [row: number, before: string | null] {
      const { x, y } = point.current
      const tiers = [...root!.querySelectorAll<HTMLElement>('[data-tier]')]
      const under = tiers.findIndex((tier) => tier.getBoundingClientRect().bottom > y)
      const row = under < 0 ? tiers.length - 1 : under
      const next = [...tiers[row].querySelectorAll<HTMLElement>('[data-book]')].find((el) => {
        const box = el.getBoundingClientRect()
        return el.dataset.book !== id && box.left + box.width / 2 > x
      })
      return [row, idOf(next ?? null)]
    }

    function down(event: PointerEvent) {
      dropped = false
      const id = idOf(event.target as Element)
      if (!id || pressed || event.button !== 0 || !live.current.enabled) return
      pressed = { id, pointer: event.pointerId, touch: event.pointerType !== 'mouse' }
      point.current = { x: event.clientX, y: event.clientY, dx: 0, dy: 0 }
      if (pressed.touch) timer = window.setTimeout(lift, PRESS_MS)
    }

    function move(event: PointerEvent) {
      if (event.pointerId !== pressed?.pointer) return
      const far = Math.hypot(event.clientX - point.current.x, event.clientY - point.current.y)
      if (!carried) {
        if (pressed.touch) {
          if (far > FINGER_SLOP) end()
          return
        }
        if (far < MOUSE_SLOP) return
        lift()
        if (!carried) return
      }
      point.current.x = event.clientX
      point.current.y = event.clientY
      const { id, rows } = carried as { id: string; rows: string[][] }
      follow(id)
      // Always from the tiers as they were, so that books which made room come back.
      const next = put(live.current.rows, id, ...placeAt(id), live.current.room)
      if (same(rows, next)) return
      carried = { id, rows: next }
      setHeld(carried)
    }

    function end() {
      clearTimeout(timer)
      pressed = null
      if (!carried) return
      const { id, rows } = carried
      carried = null
      dropped = true
      const item = itemOf(id)
      if (item) item.style.translate = ''
      setHeld(null)
      feedback.rate('hard')
      if (!same(rows, live.current.rows)) live.current.onDrop(rows, id)
    }
    const up = (event: PointerEvent) => {
      if (event.pointerId === pressed?.pointer) end()
    }

    /** The release of a carried book is not a press on it. */
    function click(event: MouseEvent) {
      if (!dropped) return
      dropped = false
      // From the keyboard. No click followed the release when the book changed its tier.
      if (event.detail === 0) return
      event.preventDefault()
      event.stopPropagation()
    }
    const holdPage = (event: TouchEvent) => {
      if (carried) event.preventDefault()
    }
    // The browser would drag the link, or open its menu after a long press.
    const noLinkDrag = (event: Event) => event.preventDefault()
    const noMenu = (event: Event) => {
      if (pressed?.touch || dropped) event.preventDefault()
    }

    function key(event: KeyboardEvent) {
      const id = idOf(event.target as Element)
      if (!event.shiftKey || !id || !live.current.enabled) return
      const { rows, room } = live.current
      const row = rows.findIndex((ids) => ids.includes(id))
      const at = rows[row].indexOf(id)
      // Past the end of a tier it goes on to the next one.
      const places: Record<string, [row: number, at: number]> = {
        ArrowLeft: at > 0 ? [row, at - 1] : [row - 1, Infinity],
        ArrowRight: at < rows[row].length - 1 ? [row, at + 2] : [row + 1, 0],
        ArrowUp: [row - 1, at],
        ArrowDown: [row + 1, at],
      }
      const place = places[event.key]
      if (!place) return
      event.preventDefault()
      const [to, before] = place
      if (!rows[to]) return
      live.current.onDrop(put(rows, id, to, rows[to][before] ?? null, room), id)
      // On another tier it is a new element.
      requestAnimationFrame(() => itemOf(id)?.querySelector<HTMLElement>('.spine')?.focus())
    }

    root.addEventListener('pointerdown', down)
    root.addEventListener('click', click, true)
    root.addEventListener('dragstart', noLinkDrag)
    root.addEventListener('contextmenu', noMenu)
    root.addEventListener('keydown', key)
    // On the window: the element under the finger is replaced when the book changes its tier.
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    document.addEventListener('touchmove', holdPage, { passive: false })
    return () => {
      clearTimeout(timer)
      root.removeEventListener('pointerdown', down)
      root.removeEventListener('click', click, true)
      root.removeEventListener('dragstart', noLinkDrag)
      root.removeEventListener('contextmenu', noMenu)
      root.removeEventListener('keydown', key)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      document.removeEventListener('touchmove', holdPage)
    }
  }, [ready])

  return held
}
