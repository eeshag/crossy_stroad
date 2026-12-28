import { createHopper } from './hopper.js'
import { createRowMesh, groundHeight } from './models.js'
import { createStage, runLoop } from './stage.js'
import { createLane, laneDirection, laneLines, updateLane } from './traffic.js'

const COLS = 11
const LANES = 4
const CURB = 2
const GRASS = { surface: 'grass', props: ['tree', 'house', 'tree', 'bush'], density: 0.6 }

/** The home page scene: a pedestrian fidgeting at the edge of a stroad. */
export function createHeroScene(canvas) {
  const stage = createStage(canvas, { minHeight: 9, minWidth: 9 })
  const lanes = []
  const meshes = []

  for (let row = -10; row < 18; row += 1) {
    const lane = row - CURB - 1
    const isRoad = lane >= 0 && lane < LANES
    const isStrip = row === CURB + LANES + 2
    const isWalk = row === CURB || row === CURB + LANES + 1 || isStrip
    const surface = isRoad ? 'road' : isWalk ? 'sidewalk' : 'grass'
    const cells = Array.from({ length: COLS }, (_, col) => {
      if (isStrip) return { surface, prop: col % 4 === 1 ? 'mart' : 'shop' }
      if (surface !== 'grass') return { surface }
      return { surface, prop: (col * 5 + row * 3 + 40) % 7 < 3 ? (col % 3 ? 'tree' : 'house') : undefined }
    })
    const side = isStrip ? { surface, props: ['shop'], density: 1 } : surface === 'grass' ? GRASS : { surface }
    const mesh = createRowMesh({ index: row + 10, z: 0, cells, side, lines: isRoad ? laneLines(lane, LANES) : {} })
    mesh.position.z = -row
    stage.scene.add(mesh)
    meshes.push(mesh)
    if (isRoad) {
      const traffic = createLane({
        cols: COLS,
        speed: 1.8 + lane * 0.35,
        dir: laneDirection(lane, LANES),
        gap: [1.8, 4.5],
        kinds: ['car', 'car', 'truck', 'bus'],
      })
      lanes.push(traffic)
      stage.addTraffic(traffic, -row)
    }
  }

  const hopper = createHopper({
    deltas: { left: [-1, 0], right: [1, 0], forward: [0, 1] },
    // Never brave enough to step off the curb.
    canStand: (col, row) => row === CURB && col >= 3 && col <= 7,
  })
  hopper.reset(5, CURB)
  stage.focus.x = 5
  stage.focus.z = -(CURB + 1.8)

  let wait = 1
  const stop = runLoop((dt) => {
    lanes.forEach((lane) => {
      updateLane(lane, dt)
      stage.syncTraffic(lane)
    })
    wait -= dt
    if (wait <= 0) {
      hopper.move(['left', 'right', 'forward', 'forward'][Math.floor(Math.random() * 4)])
      wait = 0.5 + Math.random() * 1.1
    }
    hopper.update(dt)
    stage.posePlayer(hopper, -hopper.y, -hopper.nudge.y, groundHeight('sidewalk'), dt)
    stage.render(dt)
  })

  return {
    destroy() {
      stop()
      meshes.forEach((mesh) => mesh.geometry.dispose())
      stage.destroy()
    },
  }
}
