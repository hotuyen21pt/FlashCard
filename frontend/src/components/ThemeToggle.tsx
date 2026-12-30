import type { MouseEvent } from 'react'
import { Icon } from './Icon'

function toggle(event: MouseEvent) {
  const root = document.documentElement
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  const swap = () => {
    root.dataset.theme = next
    localStorage.setItem('flashcard.theme', next)
  }
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    swap()
    return
  }
  // The new theme spreads out from the button.
  const box = event.currentTarget.getBoundingClientRect()
  root.style.setProperty('--reveal-x', `${box.left + box.width / 2}px`)
  root.style.setProperty('--reveal-y', `${box.top + box.height / 2}px`)
  root.dataset.revealing = ''
  document.startViewTransition(swap).finished.finally(() => delete root.dataset.revealing)
}

/** The page's first theme is set in public/theme.js. */
export function ThemeToggle({ className = 'btn-plain' }: { className?: string }) {
  return (
    <button
      type="button"
      className={`btn px-2.5 ${className}`}
      aria-label="Đổi giao diện ngày đêm"
      title="Đổi giao diện ngày đêm"
      onClick={toggle}
    >
      <span className="dark:hidden">
        <Icon name="moon" />
      </span>
      <span className="hidden dark:block">
        <Icon name="sun" />
      </span>
    </button>
  )
}
