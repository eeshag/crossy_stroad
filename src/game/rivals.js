import { createHopper } from './hopper.js'

const DELTAS = { forward: [0, 1], backward: [0, -1], left: [-1, 0], right: [1, 0] }
// Hops waiting to be shown. Any more than this and they skip ahead instead.
const PATIENCE = 4
// Nobody can be this many rows from where they last were.
const TOO_FAR = 40

/** The other people in a race, hopping wherever their own browsers say. */
export function createRivals(stage, racers, startCol, startRow) {
  const rivals = new Map(
    racers.map((racer) => {
      const hopper = createHopper({ deltas: DELTAS, canStand: () => true })
      hopper.reset(startCol(racer.id), startRow)
      return [racer.id, { ...racer, hopper, person: stage.addPerson(racer), moves: [], row: startRow, best: startRow, out: false, ending: null }]
    }),
  )

  function follow(rival) {
    const { hopper, moves } = rival
    if (hopper.isHopping()) return
    if (!moves.length) {
      if (rival.ending) {
        const { x, y, how } = rival.ending
        Object.assign(hopper, { x, y, dead: how })
        rival.ending = null
      }
      return
    }
    if (moves.length > PATIENCE) {
      const [col, row] = moves.at(-1)
      moves.length = 0
      hopper.place(col, row)
      return
    }
    const [col, row] = moves.shift()
    const step = Object.keys(DELTAS).find((name) => hopper.col + DELTAS[name][0] === col && hopper.row + DELTAS[name][1] === row)
    if (step) hopper.move(step)
    else hopper.place(col, row)
  }

  return {
    all: () => [...rivals.values()],

    hop(id, { col, row }) {
      const rival = rivals.get(id)
      if (!rival || rival.out || Math.abs(row - rival.row) > TOO_FAR) return
      rival.row = row
      rival.moves.push([col, row])
    },

    /** Hops are sent as they start, but only count once they land. */
    out(id, { row, best, x, y, how }) {
      const rival = rivals.get(id)
      if (!rival || rival.out || Math.abs(row - rival.row) > TOO_FAR) return
      rival.out = true
      rival.best = Math.min(best, Math.max(rival.best, rival.row) + 1)
      rival.ending = { x, y, how: how === 'hit' || how === 'fall' ? how : null }
    },

    leave(id) {
      rivals.get(id)?.person.remove()
      rivals.delete(id)
    },

    update(dt, ground) {
      rivals.forEach((rival) => {
        const { hopper, person } = rival
        follow(rival)
        if (!hopper.dead) hopper.update(dt)
        if (!rival.out) rival.best = Math.max(rival.best, hopper.row)
        person.pose(hopper, -hopper.y, 0, ground(hopper), dt)
      })
    },

    destroy() {
      rivals.forEach(({ person }) => person.remove())
    },
  }
}
