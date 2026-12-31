// Carrying a book to another place on the shelf: with the mouse at once, with a finger after
// a short press, so that a swipe still scrolls the page. Shift and an arrow key do the same.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { feedback } from './feedback'

const PRESS_MS = 350
const MOUSE_SLOP = 6
const FINGER_SLOP = 10

interface Options {
  shelf: RefObject<HTMLElement | null>
  /** The books as they stand now. */
  ids: string[]
  enabled: boolean
  /** The bookcase is on the page. */
  ready: boolean
  onDrop(order: string[], id: string): void
}

const idOf = (el: Element | null) => el?.closest<HTMLElement>('[data-book]')?.dataset.book ?? null

export function useBookDrag({ shelf, ids, enabled, ready, onDrop }: Options) {
  /** The order while a book is carried. */
  const [held, setHeld] = useState<{ id: string; order: string[] } | null>(null)
  const live = useRef({ ids, enabled, onDrop })
  const point = useRef({ x: 0, y: 0, dx: 0, dy: 0 })
  useLayoutEffect(() => {
    live.current = { ids, enabled, onDrop }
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
    let carried: { id: string; order: string[] } | null = null
    let timer = 0
    let dropped = false

    function lift() {
      const { id } = pressed!
      const box = itemOf(id)?.getBoundingClientRect()
      if (!box) return
      point.current.dx = point.current.x - box.left
      point.current.dy = point.current.y - box.top
      carried = { id, order: live.current.ids }
      setHeld(carried)
      feedback.flip()
    }

    /** How many of the other books stand before the pointer. */
    function placeAt(id: string) {
      const { x, y } = point.current
      const others = [...root!.querySelectorAll<HTMLElement>('[data-book]')].filter(
        (el) => el.dataset.book !== id,
      )
      return others.filter((el) => {
        const box = el.getBoundingClientRect()
        return box.bottom <= y || (box.top <= y && box.left + box.width / 2 < x)
      }).length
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
      const { id, order } = carried as { id: string; order: string[] }
      follow(id)
      const others = order.filter((other) => other !== id)
      const at = placeAt(id)
      if (order.indexOf(id) === at) return
      carried = { id, order: [...others.slice(0, at), id, ...others.slice(at)] }
      setHeld(carried)
    }

    function end() {
      clearTimeout(timer)
      pressed = null
      if (!carried) return
      const { id, order } = carried
      carried = null
      dropped = true
      const item = itemOf(id)
      if (item) item.style.translate = ''
      setHeld(null)
      feedback.rate('hard')
      if (order.join() !== live.current.ids.join()) live.current.onDrop(order, id)
    }
    const up = (event: PointerEvent) => {
      if (event.pointerId === pressed?.pointer) end()
    }

    /** The release of a carried book is not a press on it. */
    function click(event: MouseEvent) {
      if (!dropped) return
      dropped = false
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
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      const id = idOf(event.target as Element)
      if (!step || !event.shiftKey || !id || !live.current.enabled) return
      event.preventDefault()
      const order = [...live.current.ids]
      const at = order.indexOf(id)
      const next = at + step
      if (next < 0 || next >= order.length) return
      ;[order[at], order[next]] = [order[next], order[at]]
      live.current.onDrop(order, id)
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
