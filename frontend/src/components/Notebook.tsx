import type { CSSProperties, ReactNode } from 'react'

/** An open notebook: two facing pages with rings between them, one long page on phones. */
export function Notebook(props: {
  left: ReactNode
  right?: ReactNode
  rightLabel?: string
  className?: string
  style?: CSSProperties
}) {
  const { left, right, rightLabel, className = '', style } = props
  return (
    <div
      style={style}
      data-perch="notebook"
      data-perch-at="0.86"
      className={`notebook ${right ? 'notebook-open' : ''} ${className}`}
    >
      <div className="notebook-rings" aria-hidden="true" />
      <div className="notebook-page min-w-0">{left}</div>
      {right && (
        <section aria-label={rightLabel} className="notebook-page min-w-0">
          {right}
        </section>
      )}
    </div>
  )
}
