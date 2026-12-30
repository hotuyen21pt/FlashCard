import { retryReviews, useFailedReviews, useOnline, useWaitingCount } from '../lib/store'

/** Saving happens in the background, so its state is shown on whatever page is open. */
export function SaveProblem() {
  const failed = useFailedReviews()
  const waiting = useWaitingCount()
  const online = useOnline()
  if (!online) {
    return (
      <p
        role="status"
        className="animate-rise pointer-events-none fixed bottom-[max(0.375rem,env(safe-area-inset-bottom))] left-3 z-50 rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-ink shadow-lg"
      >
        Không có mạng{waiting > 0 && `, chờ lưu ${waiting}`}
      </p>
    )
  }
  if (failed === 0) return null
  return (
    <div
      role="alert"
      className="animate-rise fixed inset-x-4 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-line bg-paper py-2 pl-4 pr-2 text-sm text-ink shadow-xl"
    >
      <span>Chưa lưu được kết quả của {failed} thẻ.</span>
      <button className="btn shrink-0" onClick={retryReviews}>
        Lưu lại
      </button>
    </div>
  )
}
