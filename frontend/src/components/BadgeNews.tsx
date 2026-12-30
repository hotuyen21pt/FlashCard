import { useEffect } from 'react'
import { accent } from '../lib/accent'
import { dismissBadge, useNewBadge } from '../lib/progress'
import { Icon } from './Icon'

const SHOW_MS = 4200

/** Says on any page that a badge was earned. It goes away by itself and never blocks a tap. */
export function BadgeNews() {
  const badge = useNewBadge()
  useEffect(() => {
    if (!badge) return
    const timer = setTimeout(dismissBadge, SHOW_MS)
    return () => clearTimeout(timer)
  }, [badge])
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 grid justify-center"
    >
      {badge && (
        <div
          key={badge.id}
          style={accent(badge.color)}
          className="badge-news flex items-center gap-3 rounded-2xl border border-line bg-paper py-2.5 pl-3 pr-5 text-ink shadow-xl"
        >
          <span className="medal size-12">
            <Icon name={badge.icon} />
          </span>
          <p>
            <span className="block text-sm text-muted">Huy hiệu mới</span>
            <strong className="font-display text-lg leading-tight">{badge.name}</strong>
          </p>
        </div>
      )}
    </div>
  )
}
