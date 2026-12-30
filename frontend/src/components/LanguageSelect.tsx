import { LANGUAGES } from '../lib/speech'

interface Props {
  label: string
  value: string
  disabled?: boolean
  onChange(value: string): void
}

export function LanguageSelect({ label, value, disabled, onChange }: Props) {
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <select
        className="field"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.entries(LANGUAGES).map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
