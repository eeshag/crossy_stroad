// Reads the text maps in data/streets.js. No 3D here.

const CELLS = {
  '.': ['grass'],
  T: ['grass', 'tree'],
  H: ['grass', 'house'],
  b: ['grass', 'bush'],
  f: ['grass', 'fence'],
  s: ['sidewalk'],
  '@': ['sidewalk'],
  '*': ['sidewalk'],
  S: ['sidewalk', 'shop'],
  M: ['sidewalk', 'mart'],
  E: ['sidewalk', 'endSign'],
  B: ['sidewalk', 'busStop'],
  d: ['dirt'],
  p: ['parking'],
  C: ['parking', 'parked'],
  r: ['road'],
  x: ['road'],
}
export const FEET_PER_TILE = 20
// Walkers go a little out of their way to use a crosswalk.
const JAYWALK_COST = 3

/** Rows run from near (0) to far. */
export function readStreet(map) {
  const lines = [...map].reverse()
  const find = (mark) => {
    const row = lines.findIndex((line) => line.includes(mark))
    return row < 0 ? null : { col: lines[row].indexOf(mark), row }
  }
  const rows = lines.map((line) => ({
    line,
    cells: line.split('').map((mark) => {
      const [surface, prop] = CELLS[mark]
      return { surface, prop, crosswalk: mark === 'x' }
    }),
    traffic: /^[rx]+$/.test(line),
    crosswalk: line.indexOf('x'),
  }))
  return { rows, cols: lines[0].length, start: find('@'), goal: find('*') }
}

/** Cheapest walk from start to goal, as a list of cells after the start. */
export function findWalk({ rows, start, goal }) {
  if (!goal) return []
  const key = ({ col, row }) => `${col},${row}`
  const best = new Map([[key(start), { cost: 0, from: null, at: start }]])
  const open = [start]
  while (open.length) {
    open.sort((a, b) => best.get(key(a)).cost - best.get(key(b)).cost)
    const at = open.shift()
    if (at.col === goal.col && at.row === goal.row) break
    ;[[0, 1], [1, 0], [-1, 0], [0, -1]].forEach(([dx, dy]) => {
      const next = { col: at.col + dx, row: at.row + dy }
      const cell = rows[next.row]?.cells[next.col]
      if (!cell || cell.prop) return
      const step = cell.surface === 'road' && !cell.crosswalk ? JAYWALK_COST : 1
      const cost = best.get(key(at)).cost + step
      if (cost >= (best.get(key(next))?.cost ?? Infinity)) return
      best.set(key(next), { cost, from: at, at: next })
      open.push(next)
    })
  }
  if (!best.has(key(goal))) return null
  const walk = []
  for (let at = goal; at !== start; at = best.get(key(at)).from) walk.unshift(at)
  return walk
}
