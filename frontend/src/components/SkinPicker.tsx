import { useId, type ReactNode } from 'react'
import { setAnimal, setSkin, setWeather, SKINS, useLook } from '../lib/look'
import { ANIMALS } from '../lib/pets'
import { useLongest, WEARS } from '../lib/progress'
import { useWears, wear } from '../lib/wears'
import { Animal } from './Animal'
import { Icon } from './Icon'

/** A button that opens the choice of scenery, and of what moves in it. */
export function SkinPicker() {
  const id = useId()
  const look = useLook()
  const longest = useLongest()
  const wears = useWears()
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
      <div
        id={id}
        popover="auto"
        className="panel menu max-h-[calc(100dvh-5rem)] w-72 overflow-y-auto"
      >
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
        <fieldset className="mt-1 border-t border-line pt-1">
          <legend className="float-left w-full px-3 pb-1 pt-2 text-sm font-medium text-muted">
            Bạn đồng hành
          </legend>
          <div className="clear-left grid grid-cols-4 gap-1">
            {ANIMALS.map((kind) => (
              <Companion
                key={kind.id}
                label={kind.name}
                checked={look.cat && look.animal === kind}
                onChoose={() => setAnimal(kind.id)}
              >
                <Animal
                  kind={kind}
                  mood="calm"
                  wears={look.animal === kind ? wears : []}
                  className="mt-2 h-9 w-11"
                />
              </Companion>
            ))}
            <Companion label="Không" checked={!look.cat} onChoose={() => setAnimal(null)}>
              <span aria-hidden="true" className="mt-2 grid h-9 place-items-center">
                <Icon name="close" />
              </span>
            </Companion>
          </div>
        </fieldset>
        {look.cat && (
          <fieldset className="mt-1 border-t border-line pt-1">
            <legend className="float-left w-full px-3 pb-1 pt-2 text-sm font-medium text-muted">
              Phụ kiện, học đều để mở thêm
            </legend>
            <div className="clear-left grid grid-cols-2">
              {WEARS.map((item) => {
                const { id, name, days } = item
                const earned = longest >= days
                return (
                  <label
                    key={id}
                    className={`btn btn-plain justify-start gap-2 px-3 ${earned ? '' : 'text-muted'}`}
                  >
                    {earned ? (
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-(--accent)"
                        checked={wears.includes(id)}
                        onChange={(e) => wear(item, e.target.checked, longest, look.off)}
                      />
                    ) : (
                      <Icon name="lock" />
                    )}
                    <span className="text-left leading-tight">
                      {name}
                      {!earned && <span className="block text-xs">{days} ngày liền</span>}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )}
        <div className="mt-1 border-t border-line pt-1">
          <label className="btn btn-plain w-full justify-start px-3">
            <input
              type="checkbox"
              className="size-5 accent-(--accent)"
              checked={look.weather}
              onChange={(e) => setWeather(e.target.checked)}
            />
            Hoa, lá, tuyết và đèn lễ
          </label>
        </div>
      </div>
    </>
  )
}

function Companion(props: {
  label: string
  checked: boolean
  onChoose(): void
  children: ReactNode
}) {
  return (
    <label className="companion">
      <input
        type="radio"
        name="companion"
        className="sr-only"
        checked={props.checked}
        onChange={props.onChoose}
      />
      {props.children}
      {props.label}
    </label>
  )
}
