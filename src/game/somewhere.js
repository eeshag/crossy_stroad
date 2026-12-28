import { sfx } from '../lib/audio.js'
import { createHopper } from './hopper.js'
import { createGoalMesh, createRowMesh, groundHeight } from './models.js'
import { createStage, runLoop } from './stage.js'
import { createLane, laneDirection, laneHits, laneLines, updateLane } from './traffic.js'

// Extra rows of scenery above and below the map.
const MARGIN = 14

const CELLS = {
  G: { surface: 'grass' },
  X: { surface: 'grass' },
  S: { surface: 'sidewalk' },
  Y: { surface: 'sidewalk' },
  D: { surface: 'dirt' },
  R: { surface: 'road' },
  C: { surface: 'road', crosswalk: true },
  P: { surface: 'parking' },
  B: { surface: 'sidewalk', prop: 'busStop' },
  H: { surface: 'grass', prop: 'house', solid: true },
  M: { surface: 'sidewalk', prop: 'shop', solid: true },
  T: { surface: 'grass', prop: 'tree', solid: true },
  F: { surface: 'grass', prop: 'fence', solid: true },
  K: { surface: 'parking', prop: 'parked', solid: true },
}
const OFF_MAP = { surface: 'grass', props: ['tree', 'house', 'tree', 'bush'], density: 0.65 }
const DUST = { grass: '#8CC265', dirt: '#A0865F', sidewalk: '#D9D3C5', road: '#8A909C', parking: '#8A909C' }

function findCells(map, type) {
  return map.flatMap((line, row) => line.split('').flatMap((cell, col) => (cell === type ? [{ col, row }] : [])))
}

/** Group neighbouring road rows, so lanes know which half of the road they are in. */
function roadLayout(map) {
  const isRoad = (line) => /^[RC]+$/.test(line ?? '')
  const layout = new Map()
  for (let row = 0; row < map.length; row += 1) {
    if (!isRoad(map[row]) || isRoad(map[row - 1])) continue
    let lanes = 0
    while (isRoad(map[row + lanes])) lanes += 1
    for (let i = 0; i < lanes; i += 1) layout.set(row + i, { fromNear: lanes - 1 - i, lanes })
  }
  return layout
}

export function createSomewhereGame(canvas, { scenario }) {
  const { map } = scenario
  const cols = map[0].length
  const start = findCells(map, 'X')[0]
  const goals = findCells(map, 'Y')
  const stops = findCells(map, 'B')
  const roads = roadLayout(map)
  const interval = scenario.busRoute?.interval ?? 12
  const stage = createStage(canvas, { minHeight: 11.5 })
  const meshes = []
  const goalMeshes = []
  let traffic = new Map()
  let clock = 0
  let started
  let gameOver
  let won
  let usedBus
  let waitingBus
  let busTimer
  let timeLeft
  let steps
  let cause

  const cellAt = (col, row) => CELLS[map[row]?.[col]]
  const at = (list) => list.some((cell) => cell.col === hopper.col && cell.row === hopper.row)

  function sideFor(row) {
    if (roads.has(row)) return { surface: 'road' }
    const line = map[row]
    if (/^[PKS]+$/.test(line) && /[PK]/.test(line)) return { surface: 'parking', props: ['parked'], density: 0.35 }
    if (/^D+$/.test(line)) return { surface: 'dirt', props: ['rock', 'bush'], density: 0.25 }
    if (/^[SCX]+$/.test(line)) return { surface: 'sidewalk' }
    if (/^F+$/.test(line)) return { surface: 'grass', props: ['fence'], density: 1 }
    return OFF_MAP
  }

  function buildWorld() {
    for (let row = -MARGIN; row < map.length + MARGIN; row += 1) {
      const onMap = row >= 0 && row < map.length
      const cells = Array.from({ length: cols }, (_, col) => {
        if (!onMap) return { surface: 'grass', prop: (col * 7 + row * 5) % 4 === 0 ? 'house' : 'tree' }
        return cellAt(col, row)
      })
      const road = roads.get(row)
      const mesh = createRowMesh({
        index: row + MARGIN,
        z: 0,
        cells,
        side: onMap ? sideFor(row) : OFF_MAP,
        lines: road ? laneLines(road.fromNear, road.lanes) : {},
      })
      mesh.position.z = row
      stage.scene.add(mesh)
      meshes.push(mesh)
    }
    goals.forEach((goal) => {
      const mesh = createGoalMesh()
      mesh.position.set(goal.col, 1, goal.row)
      stage.scene.add(mesh)
      goalMeshes.push(mesh)
    })
  }

  function clearTraffic() {
    traffic.forEach((lane) => lane.vehicles.forEach((vehicle) => stage.scene.remove(vehicle.mesh)))
    traffic = new Map()
  }

  function spawnTraffic() {
    clearTraffic()
    roads.forEach(({ fromNear, lanes }, row) => {
      traffic.set(
        row,
        createLane({
          cols,
          speed: scenario.utopia ? 1.1 : 1.9 + (row % 3) * 0.3,
          dir: laneDirection(fromNear, lanes),
          gap: scenario.utopia ? [9, 14] : [3.4, 7],
          kinds: scenario.utopia ? ['car', 'bus'] : ['car', 'car', 'car', 'truck', 'bus'],
        }),
      )
    })
    if (scenario.parkingLevel) {
      map.forEach((line, row) => {
        // Only open aisles: cars must not drive through parked ones.
        if (!/^[PS]*P[PS]*$/.test(line)) return
        traffic.set(row, createLane({ cols, speed: 1.4, dir: row % 2 ? 1 : -1, gap: [5, 11], kinds: ['car'] }))
      })
    }
    traffic.forEach((lane, row) => stage.addTraffic(lane, row))
  }

  function hud() {
    return {
      score: Math.max(0, Math.round(timeLeft * 10 + (won ? 400 : 0))),
      timeLeft,
      started,
      gameOver,
      won,
      usedBus,
      onBus: !usedBus && at(stops),
      waitingBus,
      busTimer,
      steps,
      cause,
      distance: steps * 18,
    }
  }

  function end(reason, pose) {
    if (gameOver) return
    gameOver = true
    cause = reason
    hopper.dead = pose
    stage.shake(pose === 'hit' ? 0.45 : 0.15)
    if (pose === 'hit') stage.burst(hopper.x, 0.2, hopper.y, '#F5CB55', { count: 14, speed: 2.6, size: 0.15 })
    sfx.crash()
  }

  function onLand() {
    steps += 1
    const { surface } = cellAt(hopper.col, hopper.row)
    stage.burst(hopper.x, groundHeight(surface), hopper.y, DUST[surface], { count: 4, speed: 1.1, size: 0.09 })
    if (!at(goals) || (scenario.requiresBus && !usedBus)) return
    won = true
    gameOver = true
    stage.burst(hopper.x, 0.5, hopper.y, '#F5CB55', { count: 18, speed: 3, size: 0.14 })
    sfx.win()
  }

  const hopper = createHopper({
    deltas: { forward: [0, -1], backward: [0, 1], left: [-1, 0], right: [1, 0] },
    canStand: (col, row) => Boolean(cellAt(col, row)) && !cellAt(col, row).solid,
    onHop: () => sfx.hop(),
    onBump: () => sfx.bump(),
    onLand,
  })

  function aimCamera(ease) {
    const x = Math.max(3, Math.min(cols - 4, hopper.x))
    const z = hopper.y - stage.view.rows * 0.1
    stage.focus.x += (x - stage.focus.x) * ease
    stage.focus.z += (z - stage.focus.z) * ease
  }

  function reset() {
    started = false
    gameOver = false
    won = false
    usedBus = false
    waitingBus = false
    busTimer = interval
    timeLeft = scenario.timeLimit
    steps = 0
    cause = 'default'
    spawnTraffic()
    hopper.reset(start.col, start.row)
    aimCamera(1)
  }

  function move(direction, options) {
    if (gameOver) return
    if (!started) {
      started = true
      sfx.start()
    }
    // Hopping away from the stop gives up your place in line.
    waitingBus = false
    hopper.move(direction, options)
  }

  function boardBus() {
    if (!scenario.requiresBus || usedBus || gameOver || hopper.isHopping() || !at(stops)) return
    started = true
    waitingBus = true
  }

  function rideBus() {
    const from = stops.findIndex((stop) => stop.col === hopper.col && stop.row === hopper.row)
    const destination = stops[(from + 1) % stops.length]
    hopper.place(destination.col, destination.row)
    usedBus = true
    waitingBus = false
    sfx.bus()
    stage.burst(destination.col, 0.1, destination.row, '#F5CB55', { count: 10, speed: 1.8 })
  }

  function updatePlay(dt) {
    hopper.update(dt)
    if (gameOver || !started) return
    timeLeft = Math.max(0, timeLeft - dt)
    if (timeLeft <= 0) {
      end(scenario.transit ? 'highway' : 'behind', 'fall')
      return
    }
    if (scenario.requiresBus) {
      busTimer -= dt
      if (busTimer <= 0) {
        busTimer += interval
        if (waitingBus) rideBus()
      }
    }
    const lane = traffic.get(Math.round(hopper.y))
    if (lane && laneHits(lane, hopper.x)) end(scenario.parkingLevel ? 'parking' : 'stroad', 'hit')
  }

  function groundUnderPlayer() {
    const height = (col, row) => groundHeight(cellAt(col, row)?.surface)
    const a = height(Math.floor(hopper.x), Math.floor(hopper.y))
    const b = height(Math.ceil(hopper.x), Math.ceil(hopper.y))
    return a + (b - a) * Math.max(hopper.x % 1, hopper.y % 1)
  }

  function step(dt) {
    clock += dt
    traffic.forEach((lane) => {
      updateLane(lane, dt)
      stage.syncTraffic(lane)
    })
    if (!gameOver) updatePlay(dt)
    goalMeshes.forEach((mesh) => {
      mesh.position.y = 1 + Math.sin(clock * 3.5) * 0.12
      mesh.rotation.y = clock * 1.6
    })
    aimCamera(Math.min(1, dt * 5))
    stage.posePlayer(hopper, hopper.y, hopper.nudge.y, groundUnderPlayer(), dt)
    stage.render(dt)
  }

  buildWorld()
  reset()
  const stop = runLoop(step)

  return {
    move,
    action: boardBus,
    reset,
    getHud: hud,
    destroy() {
      stop()
      clearTraffic()
      ;[...meshes, ...goalMeshes].forEach((mesh) => mesh.geometry.dispose())
      stage.destroy()
    },
  }
}
