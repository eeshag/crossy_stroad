const HOP_SECONDS = 0.125
const BUMP_SECONDS = 0.14

// Rotation of the player model for each direction (the model faces -z).
const FACING = { forward: 0, backward: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }

/** Grid movement for the pedestrian: one tile per hop, with one buffered input. */
export function createHopper({ canStand, onLand, onHop, onBump, deltas }) {
  const hopper = {
    col: 0,
    row: 0,
    x: 0,
    y: 0,
    facing: 0,
    lift: 0,
    // 1 is the resting height; animated for squash and stretch.
    stretch: 1,
    nudge: { x: 0, y: 0 },
    dead: null,
  }
  let hop = null
  let queued = null
  let bump = null
  let landing = 0

  hopper.place = (col, row) => {
    Object.assign(hopper, { col, row, x: col, y: row, lift: 0, stretch: 1, nudge: { x: 0, y: 0 } })
    hop = null
    queued = null
    bump = null
    landing = 0
  }

  hopper.reset = (col, row) => {
    hopper.place(col, row)
    hopper.facing = 0
    hopper.dead = null
  }

  hopper.isHopping = () => Boolean(hop)

  hopper.move = (direction, { repeat = false } = {}) => {
    const delta = deltas[direction]
    if (!delta) return
    if (hop) {
      // Key-repeat is not buffered, so releasing the key stops you at once.
      if (!repeat) queued = direction
      return
    }
    hopper.facing = FACING[direction]
    const toCol = hopper.col + delta[0]
    const toRow = hopper.row + delta[1]
    if (!canStand(toCol, toRow)) {
      if (!repeat) {
        bump = { delta, t: 0 }
        onBump?.(toCol, toRow)
      }
      return
    }
    bump = null
    hopper.nudge = { x: 0, y: 0 }
    hop = { fromCol: hopper.col, fromRow: hopper.row, toCol, toRow, t: 0 }
    onHop?.(toCol, toRow)
  }

  hopper.update = (dt) => {
    if (hop) {
      hop.t = Math.min(1, hop.t + dt / HOP_SECONDS)
      const { t } = hop
      hopper.x = hop.fromCol + (hop.toCol - hop.fromCol) * t
      hopper.y = hop.fromRow + (hop.toRow - hop.fromRow) * t
      hopper.lift = Math.sin(t * Math.PI) * 0.42
      hopper.stretch = 1 + Math.sin(t * Math.PI) * 0.16
      if (t >= 1) {
        hopper.col = hop.toCol
        hopper.row = hop.toRow
        hopper.x = hopper.col
        hopper.y = hopper.row
        hopper.lift = 0
        hop = null
        landing = 1
        const next = queued
        queued = null
        onLand?.()
        if (next && !hopper.dead) hopper.move(next)
      }
      return
    }
    landing = Math.max(0, landing - dt * 8)
    hopper.stretch = 1 - Math.sin(landing * Math.PI) * 0.18
    if (bump) {
      bump.t = Math.min(1, bump.t + dt / BUMP_SECONDS)
      const push = Math.sin(bump.t * Math.PI) * 0.16
      hopper.nudge = { x: bump.delta[0] * push, y: bump.delta[1] * push }
      if (bump.t >= 1) bump = null
    }
  }

  return hopper
}
