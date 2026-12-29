import { Mesh } from 'three'
import { sfx } from '../lib/audio.js'
import { diceFor } from '../lib/dice.js'
import { createHopper } from './hopper.js'
import { storePart } from './grid/stores.js'
import { createLocalCars } from './localCars.js'
import { createGoalMesh, createRowMesh, createVehicleMesh, groundHeight } from './models.js'
import { createStage, runLoop, screenAngle } from './stage.js'
import { createLane, flowHits, laneDirection, laneHits, laneLines, updateLane } from './traffic.js'
import { buildGeometry, voxelMaterial } from './voxel.js'

// Extra rows of scenery above and below the map.
const MARGIN = 14
// Slower than this, a car is something to walk around.
const STOPPED = 0.25
// Where you sit on the tram, which is on top of it.
const TRAM_ROOF = 1.05
// How far ahead of it anything on wheels in a walkable town needs to see you.
const sightOf = (lane) => 0.95 + lane.speed * 0.1

const CELLS = {
  G: { surface: 'grass' },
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
  h: { surface: 'grass', prop: 'bush', solid: true },
  O: { surface: 'grass', prop: 'wayOut', solid: true },
  L: { surface: 'bike' },
  Q: { surface: 'tram' },
  Z: { surface: 'plaza' },
  W: { surface: 'water', solid: true },
  w: { surface: 'water', prop: 'ducks', solid: true },
  A: { surface: 'sidewalk', prop: 'flats', solid: true },
  l: { surface: 'sidewalk', prop: 'lamp', solid: true },
  n: { surface: 'sidewalk', prop: 'bench', solid: true },
  f: { prop: 'flowers', solid: true },
  m: { surface: 'plaza', prop: 'stall', solid: true },
  u: { surface: 'plaza', prop: 'cafe', solid: true },
  o: { surface: 'plaza', prop: 'fountain', solid: true },
  p: { surface: 'grass', prop: 'swing', solid: true },
  d: { surface: 'grass', prop: 'dog', solid: true },
  '#': { solid: true },
}
// Parked cars that back out: x runs east and y north.
const BACKERS = { '^': { x: 0, y: 1 }, v: { x: 0, y: -1 }, '>': { x: 1, y: 0 }, '<': { x: -1, y: 0 } }
const OFF_MAP = { surface: 'grass', props: ['tree', 'house', 'tree', 'bush'], density: 0.65 }
const DUST = { grass: '#8CC265', dirt: '#A0865F', sidewalk: '#D9D3C5', road: '#8A909C', parking: '#8A909C', bike: '#8FC7A4', tram: '#B9B4A8', plaza: '#E3B08C' }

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

/**
 * A walk across a map. Scenarios with `build` get a new map every try.
 * With a `seed`, every try has the same cars at the same moment.
 */
export function createSomewhereGame(canvas, { scenario, seed = null }) {
  const { spots = {}, shops = {}, flows = {}, utopia = false } = scenario
  const errands = Object.keys(spots).filter((mark) => spots[mark].errand)
  // The tram is one more nice thing.
  const niceThings = Object.keys(spots).length - errands.length + (scenario.tramText ? 1 : 0)
  let layout
  let map
  let cols
  let start
  let goals
  let stops
  let roads
  const stage = createStage(canvas, { minHeight: scenario.viewHeight ?? 11.5, night: scenario.dark })
  let meshes = []
  let cells
  let goalMeshes = []
  let traffic = new Map()
  let cars = null
  let clock = 0
  let started
  let gameOver
  let won
  // Marks of the spots already visited, and what the last one said.
  let found
  let notice
  // On the tram: { tram, row, dir, to }.
  let waiting
  let ride
  let timeLeft
  let steps
  let elapsed
  let cause

  /** Tiles that take the look of the row they are in. */
  function baseOf(line) {
    if (line.includes('Q')) return 'tram'
    if (line.includes('L')) return 'bike'
    if (line.includes('Z')) return 'plaza'
    return line.includes('R') ? 'road' : 'sidewalk'
  }

  function readCell(mark, line) {
    if (spots[mark]) return { surface: spots[mark].on }
    if (shops[mark]) return { surface: line.includes('Z') ? 'plaza' : 'sidewalk', prop: `shop${shops[mark]}`, solid: true }
    if (BACKERS[mark]) return { surface: 'parking', solid: true }
    if (mark === 'B' && scenario.tramText) return { surface: 'sidewalk', prop: 'tramStop' }
    if (mark === 'X') return { surface: line.includes('S') ? 'sidewalk' : 'grass' }
    if (mark === 'C') return { surface: baseOf(line), crosswalk: true }
    return { surface: baseOf(line), ...CELLS[mark] }
  }

  const cellAt = (col, row) => cells[row]?.[col]
  const at = (list) => list.some((cell) => cell.col === hopper.col && cell.row === hopper.row)

  function sideFor(row) {
    if (roads.has(row)) return { surface: 'road' }
    const line = map[row]
    if (utopia) {
      const [{ surface, prop }] = cells[row]
      if (surface === 'grass') return OFF_MAP
      return prop === 'flats' ? { surface, props: ['flats'], density: 0.9 } : { surface }
    }
    if (/^h[PKSh^v]+$/.test(line)) return { surface: 'parking', props: ['parked'], density: 0.6 }
    if (/^[PKS]+$/.test(line) && /[PK]/.test(line)) return { surface: 'parking', props: ['parked'], density: 0.35 }
    if (/^D+$/.test(line)) return { surface: 'dirt', props: ['rock', 'bush'], density: 0.25 }
    if (/^[SCX]+$/.test(line)) return { surface: 'sidewalk' }
    if (/^F+$/.test(line)) return { surface: 'grass', props: ['fence'], density: 1 }
    return OFF_MAP
  }

  function buildWorld() {
    for (let row = -MARGIN; row < map.length + MARGIN; row += 1) {
      const onMap = row >= 0 && row < map.length
      const tiles = Array.from({ length: cols }, (_, col) => {
        if (!onMap) return { surface: 'grass', prop: (col * 7 + row * 5) % 4 === 0 ? 'house' : 'tree' }
        return cellAt(col, row)
      })
      const road = roads.get(row)
      const mesh = createRowMesh({
        index: row + MARGIN,
        z: 0,
        cells: tiles,
        side: onMap ? sideFor(row) : OFF_MAP,
        lines: road ? laneLines(road.fromNear, road.lanes) : {},
      })
      mesh.position.z = row
      stage.scene.add(mesh)
      meshes.push(mesh)
    }
    if (layout.store) {
      const { id, col, row } = layout.store
      const mesh = new Mesh(buildGeometry(storePart(id)), voxelMaterial)
      // The door is right of the building's centre by half a tile.
      mesh.position.set(col - 0.5, groundHeight('sidewalk'), row)
      mesh.castShadow = true
      stage.scene.add(mesh)
      meshes.push(mesh)
    }
    goals.forEach((goal) => {
      const mesh = createGoalMesh()
      mesh.position.set(goal.col, 1, goal.row)
      stage.scene.add(mesh)
      goalMeshes.push({ mesh, ...goal })
    })
  }

  function clearWorld() {
    clearTraffic()
    ;[...meshes, ...goalMeshes.map(({ mesh }) => mesh)].forEach((mesh) => {
      stage.scene.remove(mesh)
      mesh.geometry.dispose()
    })
    meshes = []
    goalMeshes = []
  }

  function loadLayout() {
    clearWorld()
    layout = scenario.build ? scenario.build(diceFor(seed)('map')) : scenario
    map = layout.map
    cols = map[0].length
    cells = map.map((line) => line.split('').map((mark) => readCell(mark, line)))
    start = findCells(map, 'X')[0]
    stops = findCells(map, 'B')
    roads = roadLayout(map)
    // With errands to run, the last stop is back where you started.
    goals = errands.length
      ? [...errands.flatMap((mark) => findCells(map, mark).map((cell) => ({ ...cell, mark }))), { ...start, mark: 'home' }]
      : findCells(map, 'Y')
    buildWorld()
  }

  function clearTraffic() {
    traffic.forEach((lane) => lane.vehicles.forEach((vehicle) => stage.scene.remove(vehicle.mesh)))
    traffic = new Map()
    cars?.clear()
    cars = null
  }

  function spawnTraffic() {
    clearTraffic()
    const dice = diceFor(seed)('cars')
    roads.forEach(({ fromNear, lanes }, row) => {
      traffic.set(
        row,
        createLane({
          cols,
          dice,
          speed: utopia ? 1.1 : (1.9 + (row % 3) * 0.3) * (scenario.speed ?? 1),
          dir: laneDirection(fromNear, lanes),
          gap: scenario.gap ?? (utopia ? [9, 14] : [3.4, 7]),
          kinds: utopia ? ['car', 'bus'] : ['car', 'car', 'car', 'truck', 'bus'],
        }),
      )
    })
    if (scenario.parkingLevel) {
      map.forEach((line, row) => {
        // Only open aisles: cars must not drive through parked ones.
        if (!/^[PS]*P[PS]*$/.test(line)) return
        traffic.set(row, createLane({ cols, dice, speed: scenario.laneSpeed ?? 1.4, dir: row % 2 ? 1 : -1, gap: scenario.laneGap ?? [5, 11], kinds: ['car'] }))
      })
    }
    Object.entries(flows).forEach(([row, flow]) => traffic.set(Number(row), createLane({ cols, dice, ...flow })))
    traffic.forEach((lane, row) => stage.addTraffic(lane, row))
    const backers = map.flatMap((line, row) =>
      line.split('').flatMap((mark, col) => (BACKERS[mark] ? [{ x: col, y: -row, back: BACKERS[mark] }] : [])),
    )
    if (!backers.length && !layout.loops) return
    cars = createLocalCars({
      dice,
      loops: layout.loops,
      drivers: layout.drivers,
      backers,
      speed: scenario.localSpeed,
      wait: scenario.wait,
      onAdd(car) {
        car.mesh = createVehicleMesh(car)
        stage.scene.add(car.mesh)
      },
      onRemove: (car) => stage.scene.remove(car.mesh),
      onWarn: (x, y) => stage.burst(x, 0.1, -y, '#D5D2CA', { count: 3, speed: 0.8, size: 0.1 }),
    })
    poseCars()
  }

  function poseCars() {
    cars?.cars.forEach(({ mesh, x, y, heading }) => {
      mesh.position.set(x, groundHeight('road'), -y)
      mesh.rotation.y = heading
    })
  }

  /** The next stop a tram on this track will reach from here, if any. */
  function stopAlong(dir) {
    const ahead = stops.filter(({ col, row }) => row === hopper.row && (col - hopper.col) * dir > 0)
    return ahead.sort((a, b) => (a.col - b.col) * dir)[0]
  }

  /** The tram that will take you somewhere, and how long until it is here. */
  function nextTram() {
    let next = null
    traffic.forEach(({ vehicles, dir, loop, speed }, row) => {
      const to = Math.abs(row - hopper.row) <= 2 && vehicles[0].kind === 'tram' && stopAlong(dir)
      if (!to) return
      vehicles.forEach((tram) => {
        const seconds = ((((hopper.col - tram.x) * dir) % loop) + loop) % loop / speed
        if (!next || seconds < next.seconds) next = { tram, row, dir, to, seconds }
      })
    })
    return next
  }

  /** In a town built for walking, anything with wheels stops for you. */
  function yieldToWalker() {
    if (!utopia) return
    const row = Math.round(hopper.y)
    traffic.forEach((lane, at) => {
      if (lane.vehicles[0].kind === 'person') return
      const near = Math.abs(at - row) === 1 && (cellAt(hopper.col, at)?.crosswalk || traffic.has(row))
      // Wait far enough back that there is still room to step out in front.
      const room = at === row ? 0.75 : sightOf(lane) + 0.15
      lane.stopAt = !ride && (at === row || near) ? hopper.x - lane.dir * room : null
    })
  }

  /** Is something in the way here that you would have to walk around? */
  function carAt(col, row) {
    if (cars) {
      const vehicles = cars.cars.filter((car) => car.v < STOPPED && !car.home)
      if (flowHits({ vehicles }, col, -row)) return true
    }
    if (!utopia) return false
    const lane = traffic.get(row)
    return Boolean(lane?.vehicles.some((vehicle) => {
      if (vehicle.kind === 'person') return false
      const ahead = (col - vehicle.x) * lane.dir
      return ahead > -vehicle.w / 2 - 0.3 && ahead < vehicle.w / 2 + sightOf(lane)
    }))
  }

  /** The next street out of the maze, or the door once you are past them all. */
  function wayOut() {
    if (!layout.exits) return null
    const exit = layout.exits.findLast(({ row }) => row < hopper.row)
    const to = exit ?? goals[0]
    return {
      last: !exit,
      feet: (Math.abs(to.col - hopper.col) + Math.abs(to.row - hopper.row)) * 20,
      angle: screenAngle(to.col - hopper.x, hopper.y - to.row),
    }
  }

  function hud() {
    return {
      score: utopia ? found.size * 100 : Math.max(0, Math.round(timeLeft * 10 + (won ? 400 : 0))),
      timeLeft,
      started,
      gameOver,
      won,
      errands: errands.length && { done: errandsDone(), count: errands.length },
      nice: niceThings && { done: found.size - errandsDone(), count: niceThings },
      notice,
      tram: scenario.tramText && !ride && !gameOver && !hopper.isHopping() && at(stops) ? { waiting, seconds: Math.ceil(nextTram().seconds) } : null,
      riding: Boolean(ride),
      deadEnds: layout.deadEnds,
      wayOut: wayOut(),
      steps,
      elapsed,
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

  const errandsDone = () => errands.filter((mark) => found.has(mark)).length

  function find(mark, text) {
    if (found.has(mark)) return
    found.add(mark)
    notice = text
    stage.burst(hopper.x, 0.5, hopper.y, '#F5CB55', { count: 12, speed: 2.2, size: 0.12 })
    if (errandsDone() === errands.length && spots[mark]?.errand) notice += ' That was the last errand, so head home when you feel like it.'
    sfx.walk()
  }

  function onLand() {
    steps += 1
    const mark = map[hopper.row][hopper.col]
    if (spots[mark]) find(mark, spots[mark].text)
    const { surface } = cellAt(hopper.col, hopper.row)
    stage.burst(hopper.x, groundHeight(surface), hopper.y, DUST[surface], { count: 4, speed: 1.1, size: 0.09 })
    if (errands.length ? mark !== 'X' || errandsDone() < errands.length : !at(goals)) return
    won = true
    gameOver = true
    stage.burst(hopper.x, 0.5, hopper.y, '#F5CB55', { count: 18, speed: 3, size: 0.14 })
    sfx.win()
  }

  const hopper = createHopper({
    deltas: { forward: [0, -1], backward: [0, 1], left: [-1, 0], right: [1, 0] },
    canStand: (col, row) => Boolean(cellAt(col, row)) && !cellAt(col, row).solid && !carAt(col, row),
    onHop: () => sfx.hop(),
    onBump: () => sfx.bump(),
    onLand,
  })

  function aimCamera(ease) {
    const x = Math.max(3, Math.min(cols - 4, hopper.x))
    const z = hopper.y - stage.view.rows * (scenario.lookAhead ?? 0.1)
    stage.focus.x += (x - stage.focus.x) * ease
    stage.focus.z += (z - stage.focus.z) * ease
  }

  function reset() {
    if (scenario.build || !layout) loadLayout()
    started = false
    gameOver = false
    won = false
    waiting = false
    ride = null
    found = new Set()
    notice = null
    timeLeft = scenario.timeLimit ?? Infinity
    steps = 0
    elapsed = 0
    cause = 'default'
    spawnTraffic()
    hopper.reset(start.col, start.row)
    aimCamera(1)
  }

  function move(direction, options) {
    if (gameOver || ride) return
    if (!started) {
      started = true
      sfx.start()
    }
    // Hopping away from the stop gives up your place in line.
    waiting = false
    hopper.move(direction, options)
  }

  function waitForTram() {
    if (!scenario.tramText || gameOver || ride || hopper.isHopping() || !at(stops)) return
    started = true
    waiting = true
  }

  function updateTram() {
    if (ride) {
      const { tram, row, dir, to } = ride
      Object.assign(hopper, { x: tram.x, y: row, lift: TRAM_ROOF, stretch: 1, facing: (-dir * Math.PI) / 2 })
      if ((tram.x - to.col) * dir < 0) return
      ride = null
      hopper.place(to.col, to.row)
      find('tram', scenario.tramText)
      return
    }
    if (!waiting) return
    const next = nextTram()
    if (Math.abs(next.tram.x - hopper.col) > 0.3) return
    ride = next
    waiting = false
    sfx.bus()
  }

  function updatePlay(dt) {
    if (!ride) hopper.update(dt)
    if (gameOver || !started) return
    elapsed += dt
    timeLeft = Math.max(0, timeLeft - dt)
    if (timeLeft <= 0) {
      end(scenario.late ?? 'behind', 'fall')
      return
    }
    if (utopia) {
      updateTram()
      return
    }
    const vehicles = cars?.cars.filter((car) => car.v >= STOPPED) ?? []
    if (flowHits({ vehicles }, hopper.x, -hopper.y)) {
      end(scenario.localHit ?? 'parking', 'hit')
      return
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
    // A fixed walk starts from the same moment, however long you wait.
    const moving = started || seed == null ? dt : 0
    yieldToWalker()
    traffic.forEach((lane) => {
      updateLane(lane, moving)
      stage.syncTraffic(lane)
    })
    cars?.update(moving)
    poseCars()
    if (!gameOver) updatePlay(dt)
    goalMeshes.forEach(({ mesh, mark }) => {
      // Home is only a goal once everything else is done.
      mesh.visible = mark === 'home' ? errandsDone() === errands.length : !found.has(mark)
      // High enough to leave the sign on the shop behind it readable.
      mesh.position.y = (errands.length ? 1.7 : 1) + Math.sin(clock * 3.5) * 0.12
      mesh.rotation.y = clock * 1.6
    })
    aimCamera(Math.min(1, dt * 5))
    stage.posePlayer(hopper, hopper.y, hopper.nudge.y, groundUnderPlayer(), dt)
    stage.render(dt)
  }

  reset()
  const stop = runLoop(step)

  return {
    move,
    action: waitForTram,
    reset,
    getHud: hud,
    destroy() {
      stop()
      clearWorld()
      stage.destroy()
    },
  }
}
