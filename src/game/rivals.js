import { createHopper } from './hopper.js'

// Seconds before a race starts, with the traffic already moving.
export const COUNTDOWN = 3.5
// Seconds someone lies in the road before starting again, in Errand Run.
export const FLAT = 1.4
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
      return [racer.id, { ...racer, hopper, person: stage.addPerson(racer), moves: [], row: startRow, best: startRow, done: 0, at: 0, down: null, out: false, ending: null }]
    }),
  )

  function follow(rival) {
    const { hopper, moves } = rival
    if (hopper.isHopping() || rival.down) return
    if (!moves.length) {
      if (rival.ending) {
        const { x, y, how } = rival.ending
        Object.assign(hopper, { x, y, dead: how })
        rival.ending = null
      }
      return
    }
    if (moves.length > PATIENCE) {
      const { col, row } = moves.at(-1)
      moves.length = 0
      hopper.place(col, row)
      return
    }
    const { col, row, hit } = moves.shift()
    if (hit) {
      Object.assign(hopper, { x: hit.x, y: hit.y, dead: 'hit' })
      rival.down = { col, row, left: FLAT }
      return
    }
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
      rival.moves.push({ col, row })
    },

    /** Errand Run: hit at x, y, and starting again from col, row. */
    hit(id, { x, y, col, row }) {
      const rival = rivals.get(id)
      if (!rival || rival.out) return
      rival.row = row
      rival.moves.push({ col, row, hit: { x, y } })
    },

    /** Errand Run: how many errands they have done, and when the last one was. */
    done(id, { done, at }) {
      const rival = rivals.get(id)
      if (rival && !rival.out && done > rival.done) Object.assign(rival, { done, at })
    },

    /** Errand Run: finished, gone, or out of time. */
    finish(id, { done, at, x, y, how }) {
      const rival = rivals.get(id)
      if (rival && !rival.out) Object.assign(rival, { done, at, out: true, ending: { x, y, how } })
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
        const { hopper, person, down } = rival
        if (down) {
          down.left -= dt
          if (down.left <= 0) {
            hopper.reset(down.col, down.row)
            rival.down = null
          }
        }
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

/**
 * People who come and go, on a walk whose rows count down the screen. friends()
 * lists everyone, and each one in `walk` is shown wherever their `moves` lead.
 */
export function createWalkers(stage, friends, walk) {
  const deltas = { forward: [0, -1], backward: [0, 1], left: [-1, 0], right: [1, 0] }
  const shown = new Map()

  function follow({ hopper }, { moves }) {
    if (hopper.isHopping() || !moves.length) return
    const { col, row } = moves.length > PATIENCE ? moves.splice(0).at(-1) : moves.shift()
    const step = Object.keys(deltas).find((name) => hopper.col + deltas[name][0] === col && hopper.row + deltas[name][1] === row)
    if (step) hopper.move(step)
    else hopper.place(col, row)
  }

  return {
    update(dt, ground) {
      const here = new Map(friends().filter((friend) => friend.walk === walk).map((friend) => [friend.id, friend]))
      shown.forEach(({ person }, id) => {
        if (here.has(id)) return
        person.remove()
        shown.delete(id)
      })
      here.forEach((friend, id) => {
        if (!shown.has(id)) {
          if (!friend.moves.length) return
          const hopper = createHopper({ deltas, canStand: () => true })
          const { col, row } = friend.moves.splice(0).at(-1)
          hopper.reset(col, row)
          shown.set(id, { hopper, person: stage.addPerson(friend) })
        }
        const walker = shown.get(id)
        follow(walker, friend)
        walker.hopper.update(dt)
        walker.person.pose(walker.hopper, walker.hopper.y, 0, ground(walker.hopper), dt)
      })
    },
    destroy() {
      shown.forEach(({ person }) => person.remove())
    },
  }
}
