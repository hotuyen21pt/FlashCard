import { useSyncExternalStore } from 'react'

/** Whether a CSS media query matches now, such as '(min-width: 1024px)'. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query)
      media.addEventListener('change', changed)
      return () => media.removeEventListener('change', changed)
    },
    () => matchMedia(query).matches,
  )
}
