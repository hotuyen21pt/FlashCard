import { useMemo } from 'react'
import { setOff, useLook } from './look'
import { useLongest, WEARS, type Wear } from './progress'

type Item = (typeof WEARS)[number]

/** What the companion wears: in each place the best thing it has that was not taken off. */
export function useWears(): Wear[] {
  const longest = useLongest()
  const { off } = useLook()
  return useMemo(() => {
    const has = WEARS.filter(({ id, days }) => longest >= days && !off.includes(id))
    return has.filter((item, i) => !has.slice(i + 1).some(sameSpot(item))).map(({ id }) => id)
  }, [longest, off])
}

const sameSpot = (a: Item) => (b: Item) => a.spot === b.spot

/** Putting something on takes off what was in its place. What is not earned yet stays as it is. */
export function wear(item: Item, on: boolean, longest: number, off: string[]) {
  const others = WEARS.filter(sameSpot(item)).filter(({ days }) => longest >= days)
  const place: string[] = others.map(({ id }) => id)
  const rest = off.filter((id) => id && !place.includes(id))
  setOff([...rest, ...place.filter((id) => !on || id !== item.id)])
}
