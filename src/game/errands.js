import { pickHeadline } from '../data/headlines.js'
import { RACE_ERRANDS } from '../data/racers.js'
import { sfx } from '../lib/audio.js'
import { diceFor } from '../lib/dice.js'
import { DOOR, PERIOD, ROAD, wrap } from './grid/city.js'
import { cityFor, nextErrand } from './grid/errandList.js'
import { createLotTraffic } from './grid/lots.js'
import { createChunkMesh, createCrosswalkMesh, setCrosswalk } from './grid/models.js'
import { createGridTraffic } from './grid/traffic.js'
import { createHopper } from './hopper.js'
import { createGoalMesh, createSignalMesh, createVehicleMesh, groundHeight, signalFace } from './models.js'
import { COUNTDOWN, createRivals, FLAT } from './rivals.js'
import { createStage, runLoop, screenAngle } from './stage.js'
import { flowHits } from './traffic.js'

const START = { col: ROAD + 5, row: ROAD }
const START_TIME = 20
const STOPPED = 0.25
const DUST = { grass: '#8CC265', dirt: '#A0865F', sidewalk: '#D9D3C5', road: '#8A909C', parking: '#8A909C' }

// Where everyone in a race starts, along the sidewalk but not in a driveway.
const RACE_COLS = [5, 4, 6, 7, 3, 8, 10, 1].map((col) => ROAD + col)
// Seconds the others get after someone finishes, and the longest race there is.
const LAST_CALL = 30
const LONGEST = 240
// Seconds before you can walk again after a hit, and how long cars miss you
// once you do.
const RECOVER = 3
const MERCY = 1.5
// Seconds before the camera leaves you for someone still running errands.
const LAST_LOOK = 1.8
// Farther than this, the camera cuts instead of flying there.
const CUT = 14

// A preview's camera: tiles per second, and seconds at each end.
const TOUR_SPEED = 2.2
const TOUR_REST = 3

/**
 * Errand Run: an endless city grid where every trip is a little farther.
 * `rules` are a daily challenge's; see data/daily.js. With a `seed`, every run
 * has the same city, errands and starting traffic.
 *
 * A `race` is { me, racers: [{ id, name, color }], startsAt, onHop, onPress,
 * onHit, onDone, onOut }, and needs a seed. Everyone gets the same city,
 * errands and lights, but cars only exist near you, so those are your own.
 */
export function createErrandGame(canvas, { rules: given = {}, seed = null, preview = false, race = null } = {}) {
  const rules = race ? { ...given, errands: RACE_ERRANDS } : given
  const touring = preview && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const stage = createStage(canvas, { minHeight: 15, minWidth: 11.5, shirt: race?.racers.find(({ id }) => id === race.me).color })
  const startCol = (id) => (race ? RACE_COLS[race.racers.findIndex((racer) => racer.id === id)] : START.col)
  const rivals = race && createRivals(stage, race.racers.filter(({ id }) => id !== race.me), startCol, START.row)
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
  // When your last errand was done, in milliseconds since the race started.
  let doneAt = 0
  // The last store you made it to, which is where a hit sends you back to.
  let safe
  // Seconds since you were hit, or null if you are fine.
  let down = null
  let mercy = 0
  // Seconds since your own race ended.
  let watching = 0

  function chooseGoal() {
    const here = { x: Math.floor(hopper.col / PERIOD), y: Math.floor(hopper.row / PERIOD) }
    const next = nextErrand({ city, dice: errandDice, here, score, last: errand, rules })
    const { block } = next
    errand = next.errand
    // At the front door, which is on the far side of the parking lot.
    goal = { col: block.x * PERIOD + ROAD + 1 + DOOR.ix, row: block.y * PERIOD + ROAD + 1 + DOOR.iy }
    goalMesh.position.set(goal.col, 1, -goal.row)
    const tiles = Math.abs(goal.col - hopper.col) + Math.abs(goal.row - hopper.row)
    if (rules.time || race) return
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
    if (!started || gameOver || down !== null || !crossing || !traffic.hasButton(crossing.x, crossing.y)) return null
    const state = traffic.buttonState(crossing.x, crossing.y)
    return { state, seconds: Math.ceil(traffic.signalAt(crossing.x, crossing.y).walkLeft ?? 0) }
  }

  function pressButton(col, row) {
    if (city.cellAt(col, row).prop !== 'begButton') return false
    const origin = (n) => Math.floor((n + 3) / PERIOD) * PERIOD
    const [x, y] = [origin(col), origin(row)]
    if (traffic.pressButton(x, y)) {
      sfx.button()
      race?.onPress({ x, y, at: clock })
    }
    return true
  }

  const raceTime = () => Math.max(0, Math.round((clock - COUNTDOWN) * 1000))

  /** Seconds left, once someone has finished or it has gone on long enough. */
  function lastCall() {
    const finished = [{ done: score, at: doneAt }, ...rivals.all()].filter(({ done }) => done === rules.errands)
    const ends = Math.min(LONGEST, ...finished.map(({ at }) => at / 1000 + LAST_CALL))
    return ends - (clock - COUNTDOWN)
  }

  function standings() {
    const me = race.racers.find(({ id }) => id === race.me)
    const all = [
      { ...me, me: true, done: score, at: doneAt, out: gameOver },
      ...rivals.all().map(({ id, name, color, done, at, out }) => ({ id, name, color, me: false, done, at, out })),
    ].sort((a, b) => b.done - a.done || a.at - b.at)
    return all.map((racer) => ({ ...racer, finished: racer.done === rules.errands, won: racer.done === all[0].done && racer.at === all[0].at }))
  }

  function raceHud() {
    if (!race) return null
    return {
      standings: standings(),
      countdown: started ? null : Math.max(1, Math.ceil(COUNTDOWN - 0.5 - clock)),
      down: down === null ? null : Math.ceil(RECOVER - down),
      left: Math.max(0, Math.ceil(lastCall())),
    }
  }

  function hud() {
    return {
      ...raceHud(),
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

  /** Your race is over: finished, out of time, or gone. */
  function stopRacing(how) {
    if (gameOver) return
    gameOver = true
    hopper.dead = how
    race.onOut({ done: score, at: doneAt, x: hopper.x, y: hopper.y, how })
  }

  /** In a race, a hit costs you time instead of the whole thing. */
  function sendBack() {
    down = 0
    hopper.dead = 'hit'
    stage.shake(0.45)
    stage.burst(hopper.x, 0.2, -hopper.y, '#F5CB55', { count: 14, speed: 2.6, size: 0.15 })
    sfx.crash()
    race.onHit({ x: hopper.x, y: hopper.y, col: safe.col, row: safe.row })
  }

  function recover(dt) {
    const before = down
    down += dt
    if (before < FLAT && down >= FLAT) {
      hopper.reset(safe.col, safe.row)
      aimCamera(1)
    }
    if (down < RECOVER) return
    down = null
    mercy = MERCY
  }

  function checkRace() {
    const others = rivals.all()
    // Nobody left can catch up, so there is nothing left to walk for.
    const ahead = others.every(({ out, done, at }) => out && (score > done || (score === done && score > 0 && doneAt < at)))
    if (ahead || lastCall() <= 0) stopRacing(null)
  }

  function end(reason, pose, vehicle) {
    if (race) {
      sendBack()
      return
    }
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
    onHop: (col, row) => {
      sfx.hop()
      race?.onHop({ col, row })
    },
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
      if (race) {
        doneAt = raceTime()
        safe = goal
        race.onDone({ done: score, at: doneAt })
      }
      if (score === rules.errands) {
        won = true
        if (race) stopRacing(null)
        else gameOver = true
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
    if (race && gameOver && watching > LAST_LOOK) {
      const [leader] = rivals.all().filter(({ out }) => !out).sort((a, b) => b.done - a.done || a.at - b.at)
      if (leader) return leader.hopper
    }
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
    if (Math.hypot(x - stage.focus.x, -y - stage.focus.z) > CUT) ease = 1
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
    hopper.reset(startCol(race?.me), START.row)
    safe = { col: hopper.col, row: hopper.row }
    tune()
    chooseGoal()
    aimCamera(1)
  }

  function move(direction, options) {
    if (gameOver || down !== null) return
    if (!started) {
      // A race starts when the countdown says so.
      if (race) return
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

  function updateTraffic(dt) {
    clock += dt
    // A fixed run starts from the same moment, however long you read the rules.
    const moving = started || seed == null || preview || race ? dt : 0
    const seen = subject()
    traffic.update(moving, Math.round(seen.x), Math.round(seen.y))
    lots.update(moving, lotSpeed, new Set(chunks.keys()))
  }

  /** Move the lights up to the moment every racer agrees on. */
  function keepRaceTime() {
    let behind = (performance.now() - race.startsAt) / 1000 + COUNTDOWN - clock
    if (behind > 1) {
      // This tab was asleep, so skip ahead instead of replaying it all.
      traffic.skip(behind)
      clock += behind
      behind = 0
    }
    const steps = Math.ceil(behind / 0.04)
    for (let i = 0; i < steps; i += 1) updateTraffic(behind / steps)
    if (!started && clock >= COUNTDOWN) {
      started = true
      sfx.start()
    }
  }

  function groundUnder({ x, y }) {
    const low = groundHeight(city.cellAt(Math.floor(x), Math.floor(y)).surface)
    const high = groundHeight(city.cellAt(Math.ceil(x), Math.ceil(y)).surface)
    return low + (high - low) * Math.max(x - Math.floor(x), y - Math.floor(y))
  }

  function updateRace(dt) {
    if (gameOver) watching += dt
    else if (down !== null) recover(dt)
    else {
      hopper.update(dt)
      // Cars miss you until a moment after you walk away from the door.
      if (hopper.col !== safe.col || hopper.row !== safe.row) mercy = Math.max(0, mercy - dt)
      if (started && !gameOver && !mercy) checkTraffic()
    }
    rivals.update(dt, groundUnder)
    if (started && !gameOver) checkRace()
  }

  function step(dt) {
    if (race) keepRaceTime()
    else updateTraffic(dt)
    forEachCar(({ mesh, x, y, heading }) => {
      mesh.position.set(x, groundHeight('road'), -y)
      mesh.rotation.y = heading
    })
    if (race) updateRace(dt)
    else if (!gameOver) {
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
    // Blink while the cars still miss you.
    const hidden = (mercy > 0 || down > FLAT) && Math.floor(clock * 7) % 2 === 1
    stage.posePlayer(hopper, -hopper.y, -hopper.nudge.y, groundUnder(hopper) - (hidden ? 60 : 0), dt)
    stage.render(dt)
  }

  reset()
  const stop = runLoop(step)

  return {
    move,
    action: () => move('forward'),
    reset,
    getHud: hud,
    rivalHop: (id, data) => rivals.hop(id, data),
    rivalPress: ({ x, y, at }) => traffic.hasButton(x, y) && traffic.pressButton(x, y, at),
    rivalHit: (id, data) => rivals.hit(id, data),
    rivalDone: (id, data) => rivals.done(id, data),
    rivalOut: (id, data) => rivals.finish(id, data),
    rivalLeave: (id) => rivals.leave(id),
    /** Leave the race, for someone who has gone to do something else. */
    giveUp: () => stopRacing('fall'),
    destroy() {
      stop()
      rivals?.destroy()
      clearWorld()
      goalMesh.geometry.dispose()
      stage.destroy()
    },
  }
}
