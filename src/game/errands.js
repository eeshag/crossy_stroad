import { pickHeadline } from '../data/headlines.js'
import { sfx } from '../lib/audio.js'
import { diceFor } from '../lib/dice.js'
import { DOOR, PERIOD, ROAD, wrap } from './grid/city.js'
import { cityFor, nextErrand } from './grid/errandList.js'
import { createLotTraffic } from './grid/lots.js'
import { createChunkMesh, createCrosswalkMesh, setCrosswalk } from './grid/models.js'
import { createGridTraffic } from './grid/traffic.js'
import { createHopper } from './hopper.js'
import { createGoalMesh, createSignalMesh, createVehicleMesh, groundHeight, signalFace } from './models.js'
import { createStage, runLoop, screenAngle } from './stage.js'
import { flowHits } from './traffic.js'

const START = { col: ROAD + 5, row: ROAD }
const START_TIME = 20
const STOPPED = 0.25
const DUST = { grass: '#8CC265', dirt: '#A0865F', sidewalk: '#D9D3C5', road: '#8A909C', parking: '#8A909C' }

// A preview's camera: tiles per second, and seconds at each end.
const TOUR_SPEED = 2.2
const TOUR_REST = 3

/**
 * Errand Run: an endless city grid where every trip is a little farther.
 * `rules` are a daily challenge's; see data/daily.js. With a `seed`, every run
 * has the same city, errands and starting traffic.
 */
export function createErrandGame(canvas, { rules = {}, seed = null, preview = false } = {}) {
  const touring = preview && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const stage = createStage(canvas, { minHeight: 15, minWidth: 11.5 })
  const chunks = new Map()
  const goalMesh = createGoalMesh()
  stage.scene.add(goalMesh)
  let city
  let traffic
  let lots
  let lotSpeed = 2
  let goal
  let errand
  let errandDice
  let started
  let gameOver
  let won
  let cause
  let headline
  let score
  let steps
  let timeLeft
  let bonus
  let clock = 0

  function chooseGoal() {
    const here = { x: Math.floor(hopper.col / PERIOD), y: Math.floor(hopper.row / PERIOD) }
    const next = nextErrand({ city, dice: errandDice, here, score, last: errand, rules })
    const { block } = next
    errand = next.errand
    // At the front door, which is on the far side of the parking lot.
    goal = { col: block.x * PERIOD + ROAD + 1 + DOOR.ix, row: block.y * PERIOD + ROAD + 1 + DOOR.iy }
    goalMesh.position.set(goal.col, 1, -goal.row)
    const tiles = Math.abs(goal.col - hopper.col) + Math.abs(goal.row - hopper.row)
    if (rules.time) return
    bonus = Math.round(18 + tiles * Math.max(0.45, 0.75 - score * 0.03))
    timeLeft = Math.min(90, timeLeft + bonus)
  }

  function syncChunks() {
    const { x, z } = stage.focus
    const wanted = new Set()
    const half = stage.view.rows / 2
    for (let cx = Math.floor((x - 19) / PERIOD); cx * PERIOD < x + 19; cx += 1) {
      for (let cy = Math.floor((-z - half - 6) / PERIOD); cy * PERIOD < -z + half + 6; cy += 1) wanted.add(`${cx},${cy}`)
    }
    chunks.forEach((chunk, key) => {
      if (wanted.has(key)) return
      stage.scene.remove(chunk.mesh)
      chunk.mesh.geometry.dispose()
      chunks.delete(key)
    })
    wanted.forEach((key) => {
      if (chunks.has(key)) return
      const [cx, cy] = key.split(',').map(Number)
      const origin = { x: cx * PERIOD, y: cy * PERIOD }
      const mesh = createChunkMesh(city, origin)
      const crossings = { h: createCrosswalkMesh('h'), v: createCrosswalkMesh('v') }
      mesh.add(crossings.h, crossings.v)
      // Signal faces for the button posts in this block's four corners.
      const posts = []
      ;[0, 1].forEach((east) => {
        ;[0, 1].forEach((north) => {
          if (!city.hasButton(cx + east, cy + north)) return
          const face = createSignalMesh()
          face.position.set(ROAD + 1 + east * 9, groundHeight('sidewalk'), -(ROAD + 1 + north * 9))
          mesh.add(face)
          posts.push({ face, x: (cx + east) * PERIOD, y: (cy + north) * PERIOD })
        })
      })
      stage.scene.add(mesh)
      chunks.set(key, { mesh, origin, crossings, posts })
    })
    chunks.forEach(({ origin, crossings, posts }) => {
      posts.forEach(({ face, x, y }) => {
        face.geometry = signalFace(traffic.buttonState(x, y))
      })
      const { axis, yellow, flashing, walk } = traffic.signalAt(origin.x, origin.y)
      // You may cross a road while the other road has the green light. The
      // crosswalk blinks when that is about to end.
      if (traffic.hasButton(origin.x, origin.y)) {
        // No button, no walk signal, no matter what the cars are doing.
        setCrosswalk(crossings.h, 'h', walk)
        setCrosswalk(crossings.v, 'v', walk)
        return
      }
      const lit = !yellow && !(flashing && Math.floor(clock * 7) % 2)
      setCrosswalk(crossings.h, 'h', lit && axis === 'v')
      setCrosswalk(crossings.v, 'v', lit && axis === 'h')
    })
  }

  /** The intersection whose corner the player is standing near. */
  function nearestCrossing() {
    const near = (n) => {
      const origin = Math.floor((n + 3) / PERIOD) * PERIOD
      return n - origin <= ROAD + 2 ? origin : null
    }
    const x = near(hopper.col)
    const y = near(hopper.row)
    return x === null || y === null ? null : { x, y }
  }

  function signalHud() {
    const crossing = nearestCrossing()
    if (!started || gameOver || !crossing || !traffic.hasButton(crossing.x, crossing.y)) return null
    const state = traffic.buttonState(crossing.x, crossing.y)
    return { state, seconds: Math.ceil(traffic.signalAt(crossing.x, crossing.y).walkLeft ?? 0) }
  }

  function pressButton(col, row) {
    if (city.cellAt(col, row).prop !== 'begButton') return false
    const origin = (n) => Math.floor((n + 3) / PERIOD) * PERIOD
    if (traffic.pressButton(origin(col), origin(row))) sfx.button()
    return true
  }

  function hud() {
    return {
      score,
      distance: steps * 20,
      started,
      gameOver,
      won,
      progress: rules.errands ? { kind: 'errands', count: rules.errands, done: score } : null,
      cause,
      headline,
      timeLeft,
      bonus,
      errand,
      signal: signalHud(),
      goal: {
        feet: (Math.abs(goal.col - hopper.col) + Math.abs(goal.row - hopper.row)) * 20,
        angle: screenAngle(goal.col - hopper.x, goal.row - hopper.y),
      },
    }
  }

  function end(reason, pose, vehicle) {
    gameOver = true
    cause = reason
    headline = pickHeadline({ cause, vehicle: vehicle?.kind })
    hopper.dead = pose
    stage.shake(pose === 'hit' ? 0.45 : 0.15)
    if (pose === 'hit') stage.burst(hopper.x, 0.2, -hopper.y, '#F5CB55', { count: 14, speed: 2.6, size: 0.15 })
    sfx.crash()
  }

  function forEachCar(visit) {
    traffic.forEachCar(visit)
    lots.forEachCar(visit)
  }

  /** A waiting car is an obstacle to walk around, not a hazard. */
  function stoppedCarAt(col, row) {
    const vehicles = []
    forEachCar((car) => car.v < STOPPED && !car.home && vehicles.push(car))
    return Boolean(flowHits({ vehicles }, col, row))
  }

  const hopper = createHopper({
    deltas: { forward: [0, 1], backward: [0, -1], left: [-1, 0], right: [1, 0] },
    canStand: (col, row) => {
      const cell = city.cellAt(col, row)
      return !cell.solid && !stoppedCarAt(col, row)
    },
    onHop: () => sfx.hop(),
    onBump: (col, row) => {
      if (!pressButton(col, row)) sfx.bump()
    },
    onLand() {
      steps += 1
      const { surface } = city.cellAt(hopper.col, hopper.row)
      stage.burst(hopper.x, groundHeight(surface), -hopper.y, DUST[surface], { count: 4, speed: 1.1, size: 0.09 })
      if (hopper.col !== goal.col || hopper.row !== goal.row) return
      score += 1
      stage.burst(hopper.x, 0.5, -hopper.y, '#F5CB55', { count: 18, speed: 3, size: 0.14 })
      sfx.win()
      if (score === rules.errands) {
        won = true
        gameOver = true
        return
      }
      chooseGoal()
      tune()
    },
  })

  function tune() {
    const difficulty = Math.min(1, score / 12)
    traffic.configure({
      speed: 3.1 + difficulty * 1.4,
      density: (1.2 + difficulty * 0.4) * (rules.traffic ?? 1),
      pickupSize: Math.min(2, Math.floor(score / 3)),
    })
    lotSpeed = (1.45 + difficulty * 1.2) * (rules.lots ?? 1)
  }

  /** A preview looks from you to the store and back, resting at each end. */
  function subject() {
    if (!touring) return hopper
    const [dx, dy] = [goal.col - hopper.x, goal.row - hopper.y]
    const travel = Math.hypot(dx, dy) / TOUR_SPEED
    const leg = Math.min(1, Math.max(0, ((clock % (travel + TOUR_REST)) - TOUR_REST) / travel))
    const back = Math.floor(clock / (travel + TOUR_REST)) % 2
    const t = back ? 1 - leg : leg
    return { x: hopper.x + dx * t, y: hopper.y + dy * t }
  }

  function aimCamera(ease) {
    const { x, y } = subject()
    stage.focus.x += (x - stage.focus.x) * ease
    stage.focus.z += (-y - stage.view.rows * 0.06 - stage.focus.z) * ease
  }

  function clearWorld() {
    traffic?.clear()
    lots?.clear()
    chunks.forEach(({ mesh }) => {
      stage.scene.remove(mesh)
      mesh.geometry.dispose()
    })
    chunks.clear()
  }

  function reset() {
    clearWorld()
    const dice = diceFor(seed)
    const { number, city: built } = cityFor(seed, rules)
    city = built
    errandDice = dice('errands')
    errand = null
    const meshes = {
      onAdd(car) {
        car.mesh = createVehicleMesh(car)
        stage.scene.add(car.mesh)
      },
      onRemove: (car) => stage.scene.remove(car.mesh),
    }
    traffic = createGridTraffic({ seed: number, city, dice, ...meshes, onWalk: () => signalHud()?.state && sfx.walk() })
    lots = createLotTraffic({
      city,
      dice,
      traffic,
      ...meshes,
      onWarn: (x, y) => stage.burst(x, 0.1, -(y + 0.4), '#D5D2CA', { count: 3, speed: 0.8, size: 0.1 }),
    })
    started = false
    gameOver = false
    won = false
    cause = 'default'
    headline = null
    score = 0
    steps = 0
    timeLeft = rules.time ?? START_TIME
    hopper.reset(START.col, START.row)
    tune()
    chooseGoal()
    aimCamera(1)
  }

  function move(direction, options) {
    if (gameOver) return
    if (!started) {
      started = true
      sfx.start()
    }
    hopper.move(direction, options)
  }

  function checkTraffic() {
    const vehicles = []
    forEachCar((car) => car.v >= STOPPED && vehicles.push(car))
    const hit = flowHits({ vehicles }, hopper.x, hopper.y)
    if (!hit) return
    const nearCorner = [hopper.x, hopper.y].every((n) => wrap(Math.round(n) + 1) <= ROAD + 1)
    if (hit.lot && wrap(Math.round(hopper.y)) === ROAD) end('sidewalk', 'hit', hit)
    else if (hit.lot) end('parking', 'hit', hit)
    else if (hit.arc || hit.turnAt != null) end('turn', 'hit', hit)
    else end(nearCorner ? 'intersection' : 'stroad', 'hit', hit)
  }

  function step(dt) {
    clock += dt
    // A fixed run starts from the same moment, however long you read the rules.
    const moving = started || seed == null || preview ? dt : 0
    const seen = subject()
    traffic.update(moving, Math.round(seen.x), Math.round(seen.y))
    lots.update(moving, lotSpeed, new Set(chunks.keys()))
    forEachCar(({ mesh, x, y, heading }) => {
      mesh.position.set(x, groundHeight('road'), -y)
      mesh.rotation.y = heading
    })
    if (!gameOver) {
      hopper.update(dt)
      if (started) {
        timeLeft = Math.max(0, timeLeft - dt)
        checkTraffic()
        if (!gameOver && timeLeft <= 0) end('late', 'fall')
      }
    }
    aimCamera(Math.min(1, dt * 6))
    syncChunks()
    goalMesh.position.y = 1 + Math.sin(clock * 3.5) * 0.12
    goalMesh.rotation.y = clock * 1.6
    const low = groundHeight(city.cellAt(Math.floor(hopper.x), Math.floor(hopper.y)).surface)
    const high = groundHeight(city.cellAt(Math.ceil(hopper.x), Math.ceil(hopper.y)).surface)
    const t = Math.max(hopper.x - Math.floor(hopper.x), hopper.y - Math.floor(hopper.y))
    stage.posePlayer(hopper, -hopper.y, -hopper.nudge.y, low + (high - low) * t, dt)
    stage.render(dt)
  }

  reset()
  const stop = runLoop(step)

  return {
    move,
    action: () => move('forward'),
    reset,
    getHud: hud,
    destroy() {
      stop()
      clearWorld()
      goalMesh.geometry.dispose()
      stage.destroy()
    },
  }
}
