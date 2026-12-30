import type { MouseEvent } from 'react'
import { reveal } from '../lib/look'
import { Icon } from './Icon'

function toggle(event: MouseEvent) {
  const root = document.documentElement
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  reveal(event.currentTarget, () => {
    root.dataset.theme = next
    localStorage.setItem('flashcard.theme', next)
  })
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
