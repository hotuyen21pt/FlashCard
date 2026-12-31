import { useId, useState, type FormEvent } from 'react'
import { accent, COLORS, colorOf, PICTURES, pictureOf, type Cover } from '../lib/accent'
import { errorText, type DeckFields } from '../lib/api'
import { deckName, localToday } from '../lib/format'
import { CoverArt } from './CoverArt'
import { Icon } from './Icon'
import { LanguageSelect } from './LanguageSelect'

const QUICK_DATES: [string, number][] = [
  ['Hôm nay', 0],
  ['Ngày mai', 1],
]

const random = (choices: unknown[]) => Math.floor(Math.random() * choices.length)

interface Props {
  deck?: DeckFields & Cover
  submitLabel: string
  onSubmit(deck: DeckFields): Promise<void>
  onCancel(): void
}

export function DeckForm({ deck, submitLabel, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(deck?.title ?? '')
  const [date, setDate] = useState(deck?.study_date ?? localToday())
  const [frontLang, setFrontLang] = useState(deck?.front_lang ?? 'en-US')
  const [backLang, setBackLang] = useState(deck?.back_lang ?? 'vi-VN')
  const [color, setColor] = useState(() => (deck ? colorOf(deck) : random(COLORS)))
  const [picture, setPicture] = useState(() => (deck ? pictureOf(deck) : random(PICTURES)))
  const [error, setError] = useState('')
  const dateId = useId()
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
        color,
        picture,
      })
    } catch (e) {
      setError(errorText(e))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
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
      <div>
        <label htmlFor={dateId} className="label">
          Ngày
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1.5fr]">
          {QUICK_DATES.map(([name, days]) => {
            const value = localToday(days)
            return (
              <button
                key={name}
                type="button"
                aria-pressed={date === value}
                className="btn pill min-h-12"
                onClick={() => setDate(value)}
              >
                {name}
              </button>
            )
          })}
          <input
            id={dateId}
            type="date"
            required
            className="field col-span-2 sm:col-span-1"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>
      <fieldset>
        <legend className="label">Ngôn ngữ, để đọc và dịch</legend>
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1 rounded-2xl bg-accent-soft p-3">
          <LanguageSelect label="Mặt trước" value={frontLang} onChange={setFrontLang} />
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
          <LanguageSelect label="Mặt sau" value={backLang} onChange={setBackLang} />
        </div>
      </fieldset>
      <fieldset style={accent(COLORS[color][1])}>
        <legend className="label">Bìa bộ thẻ</legend>
        <div className="flex justify-between gap-1">
          {COLORS.map(([name, value], i) => (
            <label key={name} title={name} className="swatch" style={accent(value)}>
              <input
                type="radio"
                name={`${dateId}color`}
                className="sr-only"
                aria-label={`Màu ${name}`}
                checked={color === i}
                onChange={() => setColor(i)}
              />
              {color === i && <Icon name="check" />}
            </label>
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {PICTURES.map((name, i) => (
            <label key={name} title={name} className="cover picture-choice">
              <CoverArt picture={i} />
              <input
                type="radio"
                name={`${dateId}picture`}
                className="sr-only"
                aria-label={`Hình ${name}`}
                checked={picture === i}
                onChange={() => setPicture(i)}
              />
              {picture === i && (
                <span className="grid size-7 place-items-center rounded-full bg-white text-[#111111]">
                  <Icon name="check" />
                </span>
              )}
            </label>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <div className="form-actions grid grid-cols-[1fr_2fr] gap-3">
        <button type="button" className="btn btn-plain min-h-12" onClick={onCancel}>
          Hủy
        </button>
        <button className="btn btn-primary min-h-12" disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
