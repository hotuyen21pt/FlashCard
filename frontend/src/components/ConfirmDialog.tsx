import { useState, type ReactNode } from 'react'
import { errorText } from '../lib/api'
import { Dialog } from './Dialog'

interface Props {
  title: string
  children: ReactNode
  onConfirm(): Promise<void>
  onClose(): void
}

export function ConfirmDialog({ title, children, onConfirm, onClose }: Props) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function confirm(close: () => void) {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      close()
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <Dialog title={title} icon="trash" danger onClose={onClose}>
      {(close) => (
        <>
          <p className="[overflow-wrap:anywhere]">{children}</p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red">
              {error}
            </p>
          )}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" className="btn" onClick={close}>
              Giữ lại
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => confirm(close)}
            >
              Xóa
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
