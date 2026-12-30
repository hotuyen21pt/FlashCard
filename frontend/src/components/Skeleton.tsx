/** Grey shapes that hold the place of content while it loads. */
export function Skeleton({ className, count = 1 }: { className: string; count?: number }) {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">Đang tải…</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`animate-pulse rounded-2xl bg-ink/10 ${className}`} />
      ))}
    </div>
  )
}
