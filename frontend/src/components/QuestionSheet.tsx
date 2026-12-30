import type { ReactNode } from 'react'

/** The ruled card that holds a question in the quiz and listening modes. */
export function QuestionSheet({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="sheet relative overflow-hidden rounded-2xl text-ink">
      <p className="border-b-2 border-accent bg-fill text-on-fill px-5 py-3 text-sm font-semibold">
        {label}
      </p>
      <div className="face-lines top-12" />
      <div className="relative flex min-h-36 flex-col items-center justify-center p-5 text-center">
        {children}
      </div>
    </div>
  )
}
