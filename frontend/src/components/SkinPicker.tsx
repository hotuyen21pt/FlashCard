import { useId } from 'react'
import { setExtra, setSkin, SKINS, useLook } from '../lib/look'
import { Icon } from './Icon'

/** A button that opens the choice of scenery, and of what moves in it. */
export function SkinPicker() {
  const id = useId()
  const look = useLook()
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        className="btn btn-plain px-2.5"
        style={{ anchorName: '--menu' }}
        aria-label="Chọn giao diện"
        title="Chọn giao diện"
      >
        <Icon name="palette" />
      </button>
      <div id={id} popover="auto" className="panel menu">
        <fieldset>
          <legend className="px-3 pb-1 pt-2 text-sm font-medium text-muted">Giao diện</legend>
          {SKINS.map(({ id: skin, name, preview }) => (
            <label key={skin} className="btn btn-plain chip w-full justify-start px-3">
              <input
                type="radio"
                name="skin"
                className="sr-only"
                checked={look.skin === skin}
                onChange={(e) => setSkin(skin, e.target.parentElement!)}
              />
              <span
                aria-hidden="true"
                className="size-7 rounded-full border border-line"
                style={{
                  background: `linear-gradient(${preview[0]} 45%, ${preview[1]} 45% 70%, ${preview[2]} 70%)`,
                }}
              />
              {name}
              {look.skin === skin && (
                <span className="ml-auto">
                  <Icon name="check" />
                </span>
              )}
            </label>
          ))}
        </fieldset>
        <div className="mt-1 border-t border-line pt-1">
          <Extra name="weather" label="Hoa, lá, tuyết rơi" on={look.weather} />
          <Extra name="cat" label="Mèo đồng hành" on={look.cat} />
        </div>
      </div>
    </>
  )
}

function Extra({ name, label, on }: { name: 'weather' | 'cat'; label: string; on: boolean }) {
  return (
    <label className="btn btn-plain w-full justify-start px-3">
      <input
        type="checkbox"
        className="size-5 accent-(--accent)"
        checked={on}
        onChange={(e) => setExtra(name, e.target.checked)}
      />
      {label}
    </label>
  )
}
