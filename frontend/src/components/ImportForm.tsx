import { useMemo, useState } from 'react'
import type { CardText } from '../lib/api'
import { MAX_IMPORT, readList } from '../lib/importCards'

const EXAMPLE = 'borrow - mượn\nachieve - đạt được\nhouse - ngôi nhà'

/** Many cards at once from a pasted list, with a look at them before they are added. */
export function ImportForm(props: {
  known: string[]
  onSubmit(cards: CardText[]): void
  onCancel(): void
}) {
  const [text, setText] = useState('')
  const { cards, left, unclear, repeated } = useMemo(
    () => readList(text, props.known),
    [text, props.known],
  )
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (cards.length > 0) props.onSubmit(cards)
      }}
    >
      <label className="block">
        <span className="label">Dán danh sách, mỗi dòng một thẻ</span>
        <textarea
          className="field min-h-36"
          rows={6}
          placeholder={EXAMPLE}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <p className="mt-2 text-sm text-muted">
        Chép hai cột từ Excel, hoặc ngăn hai mặt bằng dấu gạch, dấu bằng, chấm phẩy hay hai chấm.
      </p>
      <div role="status" className="mt-3 text-sm">
        {repeated > 0 && <p>Bỏ qua {repeated} từ đã có.</p>}
        {left > 0 && (
          <p>
            Mỗi lần nhập được {MAX_IMPORT} thẻ, {left} thẻ cuối chưa được thêm.
          </p>
        )}
        {unclear.length > 0 && (
          <p className="text-red [overflow-wrap:anywhere]">
            {unclear.length} dòng chưa rõ hai mặt: {unclear.slice(0, 3).join(' / ')}
            {unclear.length > 3 && '…'}
          </p>
        )}
      </div>
      {cards.length > 0 && (
        <ul
          tabIndex={0}
          aria-label="Xem trước"
          className="mt-3 max-h-52 overflow-y-auto rounded-xl border border-line"
        >
          {cards.map(({ front, back }) => (
            <li
              key={front}
              className="grid grid-cols-2 gap-3 border-b border-rule px-3 py-2 [overflow-wrap:anywhere] last:border-0"
            >
              <strong>{front}</strong>
              <span>{back}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="form-actions mt-5 flex justify-end gap-2.5">
        <button type="button" className="btn" onClick={props.onCancel}>
          Hủy
        </button>
        <button type="submit" className="btn btn-primary" disabled={cards.length === 0}>
          {cards.length > 0 ? `Thêm ${cards.length} thẻ` : 'Thêm thẻ'}
        </button>
      </div>
    </form>
  )
}
