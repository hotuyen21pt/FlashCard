import { usePref } from '../lib/prefs'
import { Icon } from './Icon'

const OPTIONS: [name: string, label: string, fallback: boolean][] = [
  ['reverse', 'Đảo chiều', false],
  ['shuffle', 'Trộn thẻ', false],
  ['effects', 'Âm thanh', true],
]

/** How to study, for every deck on this device. */
export function StudyOptions() {
  return (
    <div className="mt-3 flex flex-wrap gap-x-1" role="group" aria-label="Tùy chọn khi học">
      {OPTIONS.map(([name, label, fallback]) => (
        <Option key={name} name={name} label={label} fallback={fallback} />
      ))}
    </div>
  )
}

function Option({ name, label, fallback }: { name: string; label: string; fallback: boolean }) {
  const [value, setValue] = usePref(name, fallback)
  return (
    <label className="btn btn-plain option px-2 text-sm">
      <input
        type="checkbox"
        className="sr-only"
        checked={value}
        onChange={(e) => setValue(e.target.checked)}
      />
      <span aria-hidden="true" className="option-box">
        {value && <Icon name="check" />}
      </span>
      {label}
    </label>
  )
}
