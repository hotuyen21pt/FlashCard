import type { Part } from '../lib/diff'

/** Text with its mistakes marked. */
export function Marked({ parts, className }: { parts: Part[]; className: string }) {
  return parts.map((part, i) => (
    <span key={i} className={part.same ? 'diff-same' : className}>
      {part.text}
    </span>
  ))
}
