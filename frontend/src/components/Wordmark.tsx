/** The name of the app: a flash of light, and a small card. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <h1 className={`wordmark ${className}`}>
      <span className="sr-only">Flashcard</span>
      <span aria-hidden="true" className="title wordmark-flash">
        Flash
      </span>
      <span aria-hidden="true" className="wordmark-card">
        card
      </span>
    </h1>
  )
}
