// Builds the Parking Lot Purgatory lot: pairs of rows of parked cars, and
// aisles where everybody is circling for a closer space.
// Same tiles as scenarios.js.

const COLS = 19
const DOOR = 9
// How many rows of circling cars, from the store to the street.
const CIRCUITS = 3

export function buildLot(dice) {
  let gap = DOOR
  /** A new gap in every row, and never straight ahead of the last one. */
  function moveGap() {
    const from = gap
    while (Math.abs(gap - from) < 4) gap = 2 + Math.floor(dice.rand(0, COLS - 4))
  }

  /** `out` is the mark for cars that back out of this row. */
  function parkedRow(out, open) {
    const inside = Array.from({ length: COLS - 4 }, (_, i) => {
      if (i + 2 === gap) return 'P'
      const roll = dice.random()
      if (roll < 0.14) return 'P'
      return roll < 0.42 ? out : 'K'
    }).join('')
    return open ? `hP${inside}Ph` : `hh${inside}hh`
  }

  const aisle = `h${'P'.repeat(COLS - 2)}h`
  const map = ['#'.repeat(COLS), 'MMMM' + '#'.repeat(11) + 'MMMM', 'SSSSSSSSSYSSSSSSSSS', 'P'.repeat(COLS), 'P'.repeat(COLS)]
  const loops = []
  for (let i = 0; i < CIRCUITS; i += 1) {
    moveGap()
    map.push(...(i ? [parkedRow('^'), parkedRow('v')] : [parkedRow('v')]))
    const top = map.length
    map.push(aisle)
    moveGap()
    map.push(parkedRow('^', true), parkedRow('v', true), aisle)
    loops.push({ left: 1, right: COLS - 2, high: -top, low: -(top + 3), spin: i % 2 ? -1 : 1, cars: 4 })
  }
  moveGap()
  map.push(parkedRow('^'), 'SSSSSSSSSXSSSSSSSSS', ...Array(4).fill('R'.repeat(COLS)))
  return { map, loops, store: { id: 'mart', col: DOOR, row: 1 } }
}
