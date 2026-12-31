import { useId } from 'react'
import { Icon } from './Icon'

const WAYS = [
  { label: 'Mới nhất trước', newestFirst: true },
  { label: 'Cũ nhất trước', newestFirst: false },
]

/** Puts the books in the order of their days. After that they can be moved again. */
export function SortButton({ onSort }: { onSort(newestFirst: boolean): void }) {
  const id = useId()
  return (
    <div className="sorter">
      <button
        type="button"
        popoverTarget={id}
        className="btn sorter-button"
        style={{ anchorName: '--sort' }}
        aria-label="Sắp xếp sách theo ngày"
        title="Sắp xếp sách theo ngày"
      >
        <Icon name="sort" />
        <span className="max-lg:sm:hidden">Sắp xếp</span>
      </button>
      <div id={id} popover="auto" className="panel menu" style={{ positionAnchor: '--sort' }}>
        <p className="px-3 pb-1 pt-2 text-sm font-medium text-muted">Theo ngày của bộ thẻ</p>
        {WAYS.map(({ label, newestFirst }) => (
          <button
            key={label}
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            className="btn btn-plain w-full justify-start px-3"
            onClick={() => onSort(newestFirst)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
