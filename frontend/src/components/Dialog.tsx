import { useEffect, useRef, type ReactNode } from 'react'
import { accent } from '../lib/accent'
import { Icon, type IconName } from './Icon'

const CLOSE_MS = 180

interface Props {
  title: string
  icon: IconName
  wide?: boolean
  danger?: boolean
  onClose(): void
  /** Call close() rather than onClose(), so that the popup can animate out. */
  children(close: () => void): ReactNode
}

export function Dialog({ title, icon, wide, danger, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const closing = useRef(false)

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
  }, [])

  function close() {
    if (closing.current) return
    closing.current = true
    ref.current?.setAttribute('data-closing', '')
    setTimeout(onClose, CLOSE_MS)
  }

  return (
    <dialog
      ref={ref}
      aria-label={title}
      style={danger ? accent('#c23340') : undefined}
      className={`dialog ${wide ? 'sm:w-[42rem]' : 'sm:w-[29rem]'}`}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClose={onClose}
    >
      <div className="cover flex items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <span className="grid size-10 shrink-0 -rotate-6 place-items-center rounded-xl bg-white text-accent shadow-md">
          <Icon name={icon} />
        </span>
        <h2 className="title mr-10 text-xl sm:text-2xl">{title}</h2>
      </div>
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:p-6">
        {children(close)}
      </div>
      {/* Last in the DOM, so that opening the popup focuses the first field. */}
      <button
        type="button"
        className="btn btn-stage absolute right-3 top-2.5 px-2.5 sm:right-5 sm:top-3.5"
        aria-label="Đóng"
        onClick={close}
      >
        <Icon name="close" />
      </button>
    </dialog>
  )
}
