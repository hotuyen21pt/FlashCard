// Which book stands on which tier. The user decides; only a full tier passes books on.

/**
 * No tier holds more than fits on it: what is too much goes to the start of the next one,
 * or from the last one to the end of the one before. `keep` stays where it was put.
 */
export function fit<T>(rows: T[][], room: number, keep?: T): T[][] {
  const result = rows.map((row) => [...row])
  const last = result.length - 1
  for (let i = 0; i < last; i++) {
    while (result[i].length > room) {
      const from = result[i].findLastIndex((item) => item !== keep)
      result[i + 1].unshift(...result[i].splice(from, 1))
    }
  }
  for (let i = last; i > 0; i--) {
    while (result[i].length > room) {
      const from = result[i].findIndex((item) => item !== keep)
      result[i - 1].push(...result[i].splice(from, 1))
    }
  }
  return result
}

/** Puts a book on a tier, in front of another one or at the end. */
export function put(
  rows: string[][],
  id: string,
  row: number,
  before: string | null,
  room: number,
) {
  const others = rows.map((ids) => ids.filter((other) => other !== id))
  const home = before === null ? -1 : others.findIndex((ids) => ids.includes(before))
  // A book that only made room by moving to this tier goes back; then the edge is meant.
  const at = home === row ? others[row].indexOf(before!) : home < 0 || home > row ? Infinity : 0
  others[row].splice(at, 0, id)
  return fit(others, room, id)
}
