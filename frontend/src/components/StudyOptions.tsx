import { usePref } from '../lib/prefs'

const OPTIONS: [name: string, label: string, fallback: boolean][] = [
  ['reverse', 'Đảo chiều', false],
  ['shuffle', 'Trộn thẻ', false],
  ['effects', 'Âm thanh và rung', true],
]

/** How to study, for every deck on this device. */
export function StudyOptions() {
  return (
    <div className="mt-4 flex flex-wrap gap-x-5" role="group" aria-label="Tùy chọn khi học">
      {OPTIONS.map(([name, label, fallback]) => (
        <Option key={name} name={name} label={label} fallback={fallback} />
      ))}
    </div>
  )
}

function Option({ name, label, fallback }: { name: string; label: string; fallback: boolean }) {
  const [value, setValue] = usePref(name, fallback)
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-4 accent-(--accent)"
        checked={value}
        onChange={(e) => setValue(e.target.checked)}
      />
      {label}
    </label>
  )
}
