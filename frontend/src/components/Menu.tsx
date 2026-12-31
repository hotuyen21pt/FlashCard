import { useId, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/** A button that opens a small list of actions. Pressing one closes the list. */
export function Menu({ items, children }: { items: MenuItem[]; children?: ReactNode }) {
  const id = useId()
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        className="btn btn-plain px-2.5"
        style={{ anchorName: '--menu' }}
        aria-label="Thêm lựa chọn"
      >
        <Icon name="more" />
      </button>
      <div id={id} popover="auto" className="panel menu">
        {children}
        {items.map(({ icon, label, danger, disabled, onClick }) => (
          <button
            key={label}
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            className={`btn btn-plain w-full justify-start px-3 ${danger ? 'btn-danger' : ''}`}
            disabled={disabled}
            onClick={onClick}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
    </>
  )
}

export interface MenuItem {
  icon: IconName
  label: string
  danger?: boolean
  disabled?: boolean
  onClick(): void
}
