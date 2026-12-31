import { useMemo } from 'react'
import { useLook } from './look'
import { useLongest, WEARS } from './progress'

/** What the companion wears: everything that was earned and not taken off. */
export function useWears() {
  const longest = useLongest()
  const { off } = useLook()
  return useMemo(
    () => WEARS.filter(({ id, days }) => longest >= days && !off.includes(id)).map(({ id }) => id),
    [longest, off],
  )
}
