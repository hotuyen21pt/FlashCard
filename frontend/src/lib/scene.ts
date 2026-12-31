/** The movement of everything that comes from the bookcase. */
export const EASE = 'cubic-bezier(0.45, 0.2, 0.2, 1)'

export interface Scene {
  /** Resolves when the movement is over. */
  animate(
    el: Element,
    frames: Keyframe[],
    duration: number,
    delay?: number,
    easing?: string,
  ): Promise<unknown>
  /** False once the page has taken the scene away. */
  live(): boolean
}

/**
 * Plays a few movements one after another. A tap or a key skips to the end, so that
 * nobody has to wait. The result stops everything.
 */
export function playScene(run: (scene: Scene) => Promise<void>) {
  const running: Animation[] = []
  let live = true
  let hurry = false

  function skip(event: Event) {
    if (event instanceof KeyboardEvent && event.repeat) return
    hurry = true
    running.forEach((animation) => animation.finish())
  }
  addEventListener('pointerdown', skip, true)
  addEventListener('keydown', skip, true)
  run({
    animate(el, frames, duration, delay = 0, easing = EASE) {
      const animation = el.animate(frames, { duration, delay, easing, fill: 'both' })
      running.push(animation)
      if (hurry) animation.finish()
      return animation.finished
    },
    live: () => live,
    // A cancelled animation rejects; that only happens when this is taken away.
  }).catch(() => {})

  return () => {
    live = false
    removeEventListener('pointerdown', skip, true)
    removeEventListener('keydown', skip, true)
    running.forEach((animation) => animation.cancel())
  }
}
