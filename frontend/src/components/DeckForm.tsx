import { useState, type FormEvent } from 'react'
import { errorText, type DeckFields } from '../lib/api'
import { localToday } from '../lib/format'
import { LANGUAGES } from '../lib/speech'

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
    <form onSubmit={submit} className="space-y-4">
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
      <label className="block">
        <span className="label">Tiêu đề (không bắt buộc)</span>
        <input
          className="field"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <LanguageSelect label="Mặt trước đọc bằng" value={frontLang} onChange={setFrontLang} />
        <LanguageSelect label="Mặt sau đọc bằng" value={backLang} onChange={setBackLang} />
      </div>
      {error && <p role="alert" className="text-sm text-red">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-plain" onClick={onCancel}>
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
