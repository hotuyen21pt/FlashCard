import { useState } from 'react'
import { signOut, useAccount } from '../lib/account'
import { syncProgress } from '../lib/progress'
import { savedHours, turnOff } from '../lib/push'
import { sendWaiting } from '../lib/store'
import { Dialog } from './Dialog'
import { Icon } from './Icon'
import { Reminders } from './Reminders'

/** Who is signed in, the reminders of this device, and the way out. */
export function AccountButton() {
  const account = useAccount()
  const [open, setOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  /** Changes that would be lost. */
  const [unsent, setUnsent] = useState(0)

  async function leave() {
    setLeaving(true)
    if (unsent === 0) {
      const left = await sendWaiting()
      if (left > 0) {
        setUnsent(left)
        setLeaving(false)
        return
      }
    }
    await syncProgress()
    // The next person on this device must not get these reminders.
    if (savedHours()) await turnOff().catch(() => {})
    await signOut()
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-plain px-2.5"
        aria-label="Tài khoản và nhắc ôn"
        title="Tài khoản và nhắc ôn"
        onClick={() => setOpen(true)}
      >
        <Icon name="person" />
      </button>
      {open && (
        <Dialog
          title="Tài khoản"
          icon="person"
          onClose={() => {
            setOpen(false)
            setUnsent(0)
          }}
        >
          {() => (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0">
                  <span className="block text-sm text-muted">Đang đăng nhập</span>
                  <strong className="block truncate">{account?.email}</strong>
                </p>
                <button
                  type="button"
                  className={`btn shrink-0 ${unsent ? 'btn-danger' : ''}`}
                  disabled={leaving}
                  onClick={leave}
                >
                  {unsent ? 'Vẫn đăng xuất' : 'Đăng xuất'}
                </button>
              </div>
              {unsent > 0 && (
                <p role="alert" className="mt-2 text-sm text-red">
                  Còn {unsent} thay đổi chưa gửi được lên máy chủ. Đăng xuất bây giờ sẽ mất chúng.
                </p>
              )}
              <section className="mt-5 border-t border-line pt-4">
                <h3 className="mb-1 font-display text-lg font-bold">Nhắc ôn</h3>
                <Reminders />
              </section>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
