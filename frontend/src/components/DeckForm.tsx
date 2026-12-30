import { useState, type FormEvent } from 'react'
import { errorText, type DeckFields } from '../lib/api'
import { deckName, localToday } from '../lib/format'
import { LANGUAGES } from '../lib/speech'
import { Icon } from './Icon'

const QUICK_DATES: [string, number][] = [
  ['Hôm nay', 0],
  ['Ngày mai', 1],
]

interface Props {
  deck?: DeckFields
  submitLabel: string
  onSubmit(deck: DeckFields): Promise<void>
  onCancel(): void
}

export function DeckForm({ deck, submitLabel, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(deck?.title ?? '')
  const [date, setDate] = useState(deck?.study_date ?? localToday())
  const [frontLang, setFrontLang] = useState(deck?.front_lang ?? 'en-US')
  const [backLang, setBackLang] = useState(deck?.back_lang ?? 'vi-VN')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit({
        title: title.trim() || null,
        study_date: date,
        front_lang: frontLang,
        back_lang: backLang,
      })
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className="block">
          <span className="label">Ngày</span>
          <input
            type="date"
            required
            className="field"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <div className="mt-2 flex gap-2">
          {QUICK_DATES.map(([name, days]) => {
            const value = localToday(days)
            return (
              <button
                key={name}
                type="button"
                aria-pressed={date === value}
                className="btn min-h-10 rounded-full text-sm aria-pressed:border-accent-line aria-pressed:bg-accent-soft aria-pressed:text-ink"
                onClick={() => setDate(value)}
              >
                {name}
              </button>
            )
          })}
        </div>
      </div>
      <label className="block">
        <span className="label">Tiêu đề (không bắt buộc)</span>
        <input
          className="field"
          maxLength={120}
          placeholder={date && deckName({ title: null, study_date: date })}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        <LanguageSelect label="Mặt trước đọc bằng" value={frontLang} onChange={setFrontLang} />
        <button
          type="button"
          className="btn btn-plain min-h-12 px-2.5 text-ink"
          aria-label="Đổi chỗ hai ngôn ngữ"
          onClick={() => {
            setFrontLang(backLang)
            setBackLang(frontLang)
          }}
        >
          <Icon name="swap" />
        </button>
        <LanguageSelect label="Mặt sau đọc bằng" value={backLang} onChange={setBackLang} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <div className="grid grid-cols-[1fr_2fr] gap-3 pt-1">
        <button type="button" className="btn" onClick={onCancel}>
          Hủy
        </button>
        <button className="btn btn-primary" disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

function LanguageSelect(props: { label: string; value: string; onChange(value: string): void }) {
  return (
    <label className="block">
      <span className="label">{props.label}</span>
      <select
        className="field"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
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
