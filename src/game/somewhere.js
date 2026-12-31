import { Mesh } from 'three'
import { NEIGHBORS } from '../data/neighbors.js'
import { sfx } from '../lib/audio.js'
import { diceFor } from '../lib/dice.js'
import { createHopper } from './hopper.js'
import { storePart } from './grid/stores.js'
import { createLocalCars } from './localCars.js'
import { createBubbleMesh, createGoalMesh, createRowMesh, createVehicleMesh, groundHeight } from './models.js'
import { createPlazaLife } from './plazaLife.js'
import { createWalkers } from './rivals.js'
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
// People are happy to stand closer than that: where they stop, and the least
// room they need to stop in.
const PERSON_STOP = 0.5
const PERSON_ROOM = 0.68
// Seconds someone waits for you to say something back.
const TALK_SECONDS = 7
// Seconds they wait behind you before stepping around, and how far they step.
const PATIENCE = 2
const SIDESTEP = 0.5
// Seconds before someone who has said it all will start again.
const QUIET = 4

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
  t: { surface: 'plaza', prop: 'planter', solid: true },
  b: { surface: 'plaza', prop: 'bunting', solid: true },
  x: { surface: 'plaza', prop: 'pole', solid: true },
  '=': { surface: 'plaza', prop: 'mailbox', solid: true },
  s: { surface: 'plaza', prop: 'parcels', solid: true },
  // People on the square; plazaLife.js puts them there.
  ...Object.fromEntries(['N', 'U', 'E', 'J', 'I', 'V'].map((mark) => [mark, { surface: 'plaza', solid: true }])),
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
 * With a `seed`, every try has the same cars at the same moment. In a race,
 * `race` is { walk, friends, color, onHop }: see createWalkers in rivals.js.
 */
export function createSomewhereGame(canvas, { scenario, seed = null, race = null }) {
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
  const stage = createStage(canvas, { minHeight: scenario.viewHeight ?? 11.5, night: scenario.dark, shirt: race?.color })
  const walkers = race && createWalkers(stage, race.friends, race.walk)
  let meshes = []
  let cells
  let goalMeshes = []
  let traffic = new Map()
  let cars = null
  let plaza = null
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
  // Who you are talking to, and which way they faced: { person, row, line, since, facing }.
  let chat = null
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
    plaza?.dispose()
    plaza = null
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
    if (utopia) plaza = createPlazaLife(stage, map)
  }

  /** Every other person has something to say, until we run out of neighbors. */
  function meetNeighbors() {
    const deck = NEIGHBORS.map((neighbor) => [Math.random(), neighbor]).sort((a, b) => a[0] - b[0])
    const walkers = [...traffic.values()].filter(onFoot).map(({ vehicles }) => vehicles.filter((_, i) => i % 2 === 0))
    for (let i = 0; deck.length && walkers.some((list) => list[i]); i += 1) {
      walkers.forEach((list) => {
        if (!list[i] || !deck.length) return
        list[i].neighbor = deck.pop()[1]
        list[i].bubble = createBubbleMesh()
        list[i].mesh.add(list[i].bubble)
      })
    }
  }

  function clearTraffic() {
    stopTalking()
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
    if (utopia) meetNeighbors()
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

  const onFoot = (lane) => lane.vehicles[0].kind === 'person'

  /** In a town built for walking, everyone stops for you. */
  function yieldToWalker() {
    if (!utopia) return
    const row = Math.round(hopper.y)
    traffic.forEach((lane, at) => {
      if (onFoot(lane)) {
        lane.stopAt = at === row ? hopper.x - lane.dir * PERSON_STOP : null
        return
      }
      const near = Math.abs(at - row) === 1 && (cellAt(hopper.col, at)?.crosswalk || traffic.has(row))
      // Wait far enough back that there is still room to step out in front.
      const room = at === row ? 0.75 : sightOf(lane) + 0.15
      lane.stopAt = !ride && (at === row || near) ? hopper.x - lane.dir * room : null
    })
  }

  function walkerAt(col, row) {
    const lane = traffic.get(row)
    if (!utopia || !lane || !onFoot(lane)) return null
    const gap = (person) => Math.abs(person.x - col)
    const person = lane.vehicles.reduce((a, b) => (gap(b) < gap(a) ? b : a))
    return gap(person) > 1 ? null : person
  }

  /** Nobody stands nose to nose with you forever: after a moment they go around. */
  function stepAround(dt) {
    if (!utopia) return
    traffic.forEach((lane, row) => {
      if (!onFoot(lane)) return
      // The side with nothing tall standing on it.
      const side = cellAt(0, row + 1).surface === 'plaza' ? -1 : 1
      const inRow = !ride && Math.round(hopper.y) === row
      lane.vehicles.forEach((person) => {
        const ahead = (hopper.x - person.x) * lane.dir
        const blocked = inRow && !person.held && ahead > 0 && ahead < PERSON_STOP + person.w
        person.patience = blocked ? (person.patience ?? 0) + dt : 0
        if (person.patience > PATIENCE) person.aside = true
        if (!hopper.isHopping() && (!inRow || ahead < -0.75 || ahead > 2)) person.aside = false
        const step = person.step ?? 0
        const to = person.aside ? 1 : 0
        person.step = step + Math.sign(to - step) * Math.min(Math.abs(to - step), dt * 4)
        person.clear = person.aside && person.step > 0.95
        person.mesh.position.z = row + side * SIDESTEP * person.step
      })
    })
  }

  /** Bumping into someone who has something to say. */
  function talkTo(col, row) {
    const person = plaza?.personAt(col, row) ?? walkerAt(col, row)
    if (!person?.neighbor || clock < person.quietUntil) return false
    const again = chat?.person === person
    // A double tap should not skip a line.
    if (again && clock - chat.since < 0.6) return true
    const { lines } = person.neighbor
    if (!again) stopTalking()
    else if (chat.line === lines.length - 1) {
      // That was everything, so they get out of your way.
      stopTalking()
      person.quietUntil = clock + QUIET
      person.patience = PATIENCE
      return true
    }
    const facing = again ? chat.facing : person.mesh.rotation.y
    chat = { person, row, line: again ? chat.line + 1 : 0, since: clock, facing }
    person.held = true
    person.bubble.visible = false
    // Turn to face you.
    person.mesh.rotation.y = Math.atan2(row - hopper.row, hopper.col - person.x)
    sfx.button()
    return true
  }

  function stopTalking() {
    if (!chat) return
    const { person, facing } = chat
    person.held = false
    person.bubble.visible = true
    person.mesh.rotation.y = facing
    chat = null
  }

  function updateChat() {
    if (!chat) return
    const { person, row, since } = chat
    const away = Math.hypot(person.x - hopper.x, row - hopper.y)
    if (gameOver || ride || away > 1.9 || clock - since > TALK_SECONDS) stopTalking()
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
      if (vehicle.clear) return false
      const ahead = (col - vehicle.x) * lane.dir
      return ahead > -vehicle.w / 2 - 0.3 && ahead < vehicle.w / 2 + (onFoot(lane) ? PERSON_ROOM : sightOf(lane))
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
      talk: chat && { name: chat.person.neighbor.name, text: chat.person.neighbor.lines[chat.line] },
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
    onHop: (col, row) => {
      sfx.hop()
      race?.onHop({ col, row })
    },
    onBump(col, row) {
      if (!talkTo(col, row)) sfx.bump()
    },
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
    race?.onHop(start)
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

  function groundUnder({ x, y }) {
    const height = (col, row) => groundHeight(cellAt(col, row)?.surface)
    const a = height(Math.floor(x), Math.floor(y))
    const b = height(Math.ceil(x), Math.ceil(y))
    return a + (b - a) * Math.max(x % 1, y % 1)
  }

  function step(dt) {
    clock += dt
    // A fixed walk starts from the same moment, however long you wait.
    const moving = started || seed == null ? dt : 0
    updateChat()
    yieldToWalker()
    stepAround(dt)
    traffic.forEach((lane) => {
      updateLane(lane, moving)
      stage.syncTraffic(lane)
    })
    cars?.update(moving)
    poseCars()
    if (!gameOver) updatePlay(dt)
    plaza?.update(dt, hopper)
    goalMeshes.forEach(({ mesh, mark }) => {
      // Home is only a goal once everything else is done.
      mesh.visible = mark === 'home' ? errandsDone() === errands.length : !found.has(mark)
      // High enough to leave the sign on the shop behind it readable.
      mesh.position.y = (errands.length ? 1.7 : 1) + Math.sin(clock * 3.5) * 0.12
      mesh.rotation.y = clock * 1.6
    })
    aimCamera(Math.min(1, dt * 5))
    stage.posePlayer(hopper, hopper.y, hopper.nudge.y, groundUnder(hopper), dt)
    walkers?.update(dt, groundUnder)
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
      walkers?.destroy()
      clearWorld()
      stage.destroy()
    },
  }
}
