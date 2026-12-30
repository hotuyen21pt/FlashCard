import { LANGUAGES } from '../lib/speech'
import { Icon } from './Icon'

/** "Tiếng Việt" is "Việt" and "Anh (Mỹ)" is "Anh Mỹ" where there is little room. */
const short = (name: string) => name.replace('Tiếng ', '').replace(/[()]/g, '')

interface Props {
  label: string
  /** Leaves the label to screen readers, where the place already explains the choice. */
  compact?: boolean
  value: string
  disabled?: boolean
  onChange(value: string): void
}

export function LanguageSelect({ label, compact, value, disabled, onChange }: Props) {
  return (
    <label className="block min-w-0">
      <span className={compact ? 'sr-only' : 'label'}>{label}</span>
      <span className="relative block">
        <select
          className={`field appearance-none truncate ${compact ? 'min-h-11 border-transparent bg-accent-soft pl-2.5 pr-6' : 'pr-9'}`}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        >
          {Object.entries(LANGUAGES).map(([code, name]) => (
            <option key={code} value={code}>
              {compact ? short(name) : name}
            </option>
          ))}
        </select>
        <span
          className={`pointer-events-none absolute inset-y-0 grid place-items-center text-muted ${compact ? 'right-0.5 scale-75' : 'right-2.5'}`}
        >
          <Icon name="down" />
        </span>
      </span>
    </label>
  )
}
