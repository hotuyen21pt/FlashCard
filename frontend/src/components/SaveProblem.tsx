import { retryReviews, useUnsavedReviews } from '../lib/store'

/** Ratings are saved in the background, so a failure is shown on whatever page is open. */
export function SaveProblem() {
  const count = useUnsavedReviews()
  if (count === 0) return null
  return (
    <div
      role="alert"
      className="animate-rise fixed inset-x-4 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-line bg-paper py-2 pl-4 pr-2 text-sm text-ink shadow-xl"
    >
      <span>Chưa lưu được kết quả của {count} thẻ.</span>
      <button className="btn shrink-0" onClick={retryReviews}>
        Lưu lại
      </button>
    </div>
  )
}
