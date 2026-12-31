import { Icon } from './Icon'

export function SearchField(props: {
  label: string
  placeholder: string
  value: string
  onChange(value: string): void
  className?: string
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{props.label}</span>
      <span className="pointer-events-none absolute inset-y-0 left-3.5 grid place-items-center text-muted">
        <Icon name="search" />
      </span>
      <input
        type="search"
        enterKeyHint="search"
        className={`field pl-11 ${props.className ?? ''}`}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </label>
  )
}
