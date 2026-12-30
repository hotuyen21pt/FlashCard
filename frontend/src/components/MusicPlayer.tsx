import { useId } from 'react'
import { music, useMusic } from '../lib/music'
import { Icon } from './Icon'

/** One press turns the music on or off. The volume button shows while it plays. */
export function MusicPlayer({ className = 'btn-plain' }: { className?: string }) {
  const { playing, volume } = useMusic()
  const id = useId()
  return (
    <>
      <button
        type="button"
        className={`btn px-2.5 ${className}`}
        aria-pressed={playing}
        aria-label="Nhạc nền"
        title={playing ? 'Tắt nhạc' : 'Bật nhạc lo-fi'}
        onClick={music.toggle}
      >
        {playing ? <Bars /> : <Icon name="musicOff" />}
      </button>
      {playing && (
        <>
          <button
            type="button"
            popoverTarget={id}
            className={`btn px-2.5 ${className}`}
            style={{ anchorName: '--music' }}
            aria-label="Chỉnh âm lượng"
            title="Chỉnh âm lượng"
          >
            <Icon name="sound" />
          </button>
          <div id={id} popover="auto" className="panel music-panel">
            <label className="block text-sm font-medium">
              Âm lượng nhạc
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                className="mt-3 block w-full accent-(--accent)"
                value={volume}
                onChange={(e) => music.setVolume(e.target.valueAsNumber)}
              />
            </label>
          </div>
        </>
      )}
    </>
  )
}

function Bars() {
  return (
    <span aria-hidden="true" className="flex size-5 items-end justify-center gap-[3px]">
      {[0, 0.35, 0.15].map((delay) => (
        <span
          key={delay}
          className="animate-bar h-full w-1 origin-bottom rounded-full bg-current"
          style={{ animationDelay: `-${delay}s` }}
        />
      ))}
    </span>
  )
}
