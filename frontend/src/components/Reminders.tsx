import { useState } from 'react'
import { errorText } from '../lib/api'
import { DEFAULT_HOURS, savedHours, sendTest, support, turnOff, turnOn } from '../lib/push'
import { Dialog } from './Dialog'
import { Icon } from './Icon'

const STEPS: [string, string][] = [
  ['20 phút', 'sau khi học từ mới'],
  ['8 tiếng', 'sau lần đó'],
  ['1, 3, 8 ngày…', 'thưa dần khi bạn nhớ, dày hơn khi bạn quên'],
]

/** Turns the reminders of this device on or off. */
export function Reminders() {
  const [saved, setSaved] = useState(savedHours)
  const [hours, setHours] = useState(saved ?? DEFAULT_HOURS)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const possible = support()

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true)
    setMessage('')
    try {
      await action()
      setFailed(false)
      setMessage(done)
    } catch (e) {
      setFailed(true)
      setMessage(errorText(e))
    }
    setSaved(savedHours())
    setBusy(false)
  }

  function choose(part: 'from' | 'to', value: number) {
    const next = { ...hours, [part]: value }
    setHours(next)
    if (saved) void run(() => turnOn(next), 'Đã đổi giờ nhắc.')
  }

  return (
    <>
      <p>Máy này sẽ báo khi có thẻ sắp quên, tối đa 3 lần mỗi ngày.</p>
      <ol className="mt-3 grid gap-1.5 border-l-2 border-accent-line pl-4">
        {STEPS.map(([time, when]) => (
          <li key={time}>
            <strong>{time}</strong> {when}
          </li>
        ))}
      </ol>
      {possible === 'install' && (
        <p className="mt-4 rounded-lg bg-accent-soft p-3">
          Trên iPhone, hãy bấm nút Chia sẻ trong Safari, chọn "Thêm vào MH chính", rồi mở app từ
          biểu tượng đó để bật nhắc ôn. Cần iOS 16.4 trở lên.
        </p>
      )}
      {possible === 'no' && (
        <p className="mt-4 rounded-lg bg-accent-soft p-3">
          Trình duyệt này không nhận được thông báo. Hãy mở app bằng Chrome hoặc Edge.
        </p>
      )}
      {possible === 'yes' && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <HourSelect
              label="Nhắc từ"
              value={hours.from}
              hours={range(0, hours.to - 1)}
              disabled={busy}
              onChange={(value) => choose('from', value)}
            />
            <HourSelect
              label="đến"
              value={hours.to}
              hours={range(hours.from + 1, 24)}
              disabled={busy}
              onChange={(value) => choose('to', value)}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {saved ? (
              <>
                <button
                  type="button"
                  className="btn min-h-12 flex-1"
                  disabled={busy}
                  onClick={() => run(sendTest, 'Đã gửi. Thông báo sẽ hiện sau vài giây.')}
                >
                  Gửi thử
                </button>
                <button
                  type="button"
                  className="btn min-h-12 flex-1"
                  disabled={busy}
                  onClick={() => run(turnOff, 'Đã tắt nhắc ôn trên máy này.')}
                >
                  Tắt nhắc ôn
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary min-h-12 flex-1"
                disabled={busy}
                onClick={() => run(() => turnOn(hours), 'Đã bật nhắc ôn trên máy này.')}
              >
                <Icon name="bell" />
                Bật nhắc ôn
              </button>
            )}
          </div>
        </>
      )}
      <p role={failed ? 'alert' : 'status'} className={`mt-3 text-sm ${failed ? 'text-red' : ''}`}>
        {message}
      </p>
    </>
  )
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i)

interface HourProps {
  label: string
  value: number
  hours: number[]
  disabled: boolean
  onChange(value: number): void
}

function HourSelect({ label, value, hours, disabled, onChange }: HourProps) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select
        className="field"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {hours.map((hour) => (
          <option key={hour} value={hour}>
            {hour} giờ
          </option>
        ))}
      </select>
    </label>
  )
}

/** Offered after a session, when the short reviews of the day are still to come. */
export function ReminderOffer() {
  const [open, setOpen] = useState(false)
  const [on, setOn] = useState(() => savedHours() !== null)
  if (on || support() === 'no') return null
  return (
    <>
      <button type="button" className="btn mt-3 w-full" onClick={() => setOpen(true)}>
        <Icon name="bell" />
        Nhắc tôi khi sắp quên
      </button>
      {open && (
        <Dialog
          title="Nhắc ôn"
          icon="bell"
          onClose={() => {
            setOpen(false)
            setOn(savedHours() !== null)
          }}
        >
          {() => <Reminders />}
        </Dialog>
      )}
    </>
  )
}
