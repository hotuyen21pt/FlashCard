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
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tùy chọn khi học">
      {OPTIONS.map(([name, label, fallback]) => (
        <Option key={name} name={name} label={label} fallback={fallback} />
      ))}
    </div>
  )
}

function Option({ name, label, fallback }: { name: string; label: string; fallback: boolean }) {
  const [value, setValue] = usePref(name, fallback)
  return (
    <label className="btn btn-stage chip min-h-11 rounded-full px-3 text-sm">
      <input
        type="checkbox"
        className="sr-only"
        checked={value}
        onChange={(e) => setValue(e.target.checked)}
      />
      {value && <Icon name="check" />}
      {label}
    </label>
  )
}
