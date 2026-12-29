import { pickHeadline } from '../data/headlines.js'
import { sfx } from '../lib/audio.js'
import { diceFor } from '../lib/dice.js'
import { createHopper } from './hopper.js'
import { createRowMesh, createSignalMesh, groundHeight, hash, signalFace } from './models.js'
import { createStage, runLoop } from './stage.js'
import {
  createLane,
  createTurningFlow,
  flowHits,
  laneDirection,
  laneHits,
  laneLines,
  skipLane,
  updateFlow,
  updateLane,
} from './traffic.js'

const COLS = 11
const START = { col: 5, row: 1 }
// Rows of scenery behind the start, so the world does not end at the camera.
const BACKDROP = -14
// Seconds of all-red before the walk signal, then the walk signal itself.
const CLEARANCE = 0.9
const WALK_SECONDS = 3
// Overall Endless difficulty: faster cars and smaller gaps make it harder.
const SPEED_SCALE = 1.18
const GAP_SCALE = 0.78
// A preview's camera: rows per second, and where it starts over.
const TOUR_SPEED = 0.7
const TOUR_ROWS = 45
const DUST = { grass: '#8CC265', dirt: '#A0865F', sidewalk: '#D9D3C5', road: '#8A909C', parking: '#8A909C' }

const SIDES = {
  grass: { surface: 'grass', props: ['tree', 'tree', 'house', 'bush'], density: 0.6 },
  sidewalk: { surface: 'sidewalk' },
  dirt: { surface: 'dirt', props: ['rock', 'bush'], density: 0.3 },
  road: { surface: 'road' },
  parking: { surface: 'parking', props: ['parked'], density: 0.6 },
  strip: { surface: 'sidewalk', props: ['shop', 'mart'], density: 0.85 },
}

/**
 * `rules` are a daily challenge's; see data/daily.js. With a `seed`, every run
 * has the same streets, and the same cars at the same moment. A `preview` is
 * never played: the camera wanders up the road and starts over.
 */
export function createEndlessGame(canvas, { challenge = null, timeLimit = null, rules = {}, seed = null, preview = false } = {}) {
  const lanesMode = challenge === 'lanes'
  const stage = createStage(canvas, { night: rules.dark })
  // In the dark, the only light is the one you carry, so stay beside it.
  const touring = preview && !rules.dark && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let dice
  // Seconds the traffic has been moving.
  let clock = 0
  let rows = []
  const visible = new Map()
  let started = false
  let gameOver = false
  let won = false
  let score = 0
  let maxRow = START.row
  // The row the camera is resting on; it creeps forward if you stand still.
  let cameraRow = START.row
  let cause = 'default'
  let stats
  let seenGaps
  // What a daily challenge can ask for, besides distance.
  let counts
  let timeLeft = timeLimit
  let headline = null
  // Push-to-walk crossings and streams of turning cars, by position.
  let crossings = []
  let flows = []

  const irand = (min, max) => Math.floor(dice.rand(min, max + 1))
  const chance = (odds) => dice.random() < odds

  /** Pick obstacle columns, always leaving keepClear open so a route exists. */
  function obstacles(count, props, keepClear = [5]) {
    const placed = new Map()
    for (let guard = 0; placed.size < count && guard < 40; guard += 1) {
      const col = irand(0, COLS - 1)
      if (!keepClear.includes(col)) placed.set(col, dice.pick(props))
    }
    return placed
  }

  function addRow(row) {
    rows.push({ side: SIDES[row.surface], props: new Map(), lanes: 0, ...row })
  }

  function grassRow() {
    const props = obstacles(irand(2, 4), ['tree', 'tree', 'bush'])
    if (chance(0.6)) props.set(0, 'house')
    if (chance(0.6)) props.set(COLS - 1, 'house')
    addRow({ surface: 'grass', props })
  }

  function sidewalkRow() {
    addRow({ surface: 'sidewalk' })
  }

  function gapRow() {
    const props = obstacles(irand(0, 2), ['rock', 'bush'])
    if (chance(0.5)) props.set(dice.pick([0, 2, 8, 10]), 'endSign')
    addRow({ surface: 'dirt', props, sidewalkGap: true })
  }

  // skipFar / skipNear leave a lane empty for turning cars to use instead.
  function road(lanes, { speed, gap, kinds, causeName, crosswalk, skipFar = false, skipNear = false, pickupSize }) {
    for (let i = 0; i < lanes; i += 1) {
      const empty = (skipFar && i === lanes - 1) || (skipNear && i === 0)
      addRow({
        surface: 'road',
        lanes,
        crosswalk,
        cause: causeName,
        lines: laneLines(i, lanes),
        traffic: empty
          ? null
          : createLane({
              cols: COLS,
              dice,
              speed: speed * dice.rand(0.85, 1.2),
              dir: laneDirection(i, lanes),
              gap,
              kinds,
              pickupSize,
            }),
      })
    }
  }

  function tuned(options) {
    return {
      ...options,
      speed: options.speed * SPEED_SCALE * (rules.speed ?? 1),
      gap: options.gap.map((space) => space * GAP_SCALE),
      ...(rules.trucks && { kinds: ['pickup'], pickupSize: 3 }),
    }
  }

  function parkingLot(difficulty) {
    sidewalkRow()
    for (let i = 0; i < 4; i += 1) {
      if (i % 2 === 0) {
        const props = new Map()
        for (let col = 0; col < COLS; col += 1) {
          if (col !== 5 && chance(0.42)) props.set(col, 'parked')
        }
        addRow({ surface: 'parking', props })
      } else {
        // Aisles stay free of parked cars: moving cars use them.
        addRow({
          surface: 'road',
          side: SIDES.road,
          lanes: 1,
          cause: 'parking',
          traffic: createLane({ cols: COLS, dice, ...tuned({ speed: 1.8 + difficulty * 1.2, gap: [4, 8 - difficulty * 2], kinds: ['car', 'pickup'] }), dir: dice.pick([1, -1]) }),
        })
      }
    }
    addRow({ surface: 'sidewalk', side: SIDES.strip, lotEnd: true, props: obstacles(4, ['shop', 'mart'], [4, 5, 6]) })
  }

  /** A wide road with a button you must bump to ask for a walk signal. */
  function begButtonRoad(options, difficulty) {
    const post = irand(2, 4)
    addRow({ surface: 'sidewalk', props: new Map([[post, 'begButton']]) })
    const curb = rows.length - 1
    const crosswalk = [post + 1, post + 3]
    road(irand(5, 6), { ...options, crosswalk })
    crossings.push({
      row: curb,
      end: rows.length - 1,
      post,
      crosswalk,
      state: 'idle',
      time: 0,
      wait: 3 + difficulty * 1.5,
      // The one driver who never stops for the walk signal.
      runner: irand(curb + 1, rows.length - 1),
      asked: false,
    })
  }

  /**
   * A turn-only lane that feeds a side street. Shops block the way on both
   * sides, so you share the street with turning cars or take the long way.
   */
  function turningBlock(options, difficulty) {
    if (chance(0.5)) sidewalkRow()
    else gapRow()
    const col = irand(3, 7)
    const lanes = irand(3, 4)
    road(lanes, { ...options, causeName: 'intersection', crosswalk: [col - 1, col + 1], skipFar: true })
    const fromRow = rows.length - 1
    const street = () => new Map([[col, 'road']])
    addRow({ surface: 'sidewalk', surfaces: street(), props: new Map([[col + 1, 'trafficLight']]) })
    const detour = col >= 5 ? irand(0, col - 3) : irand(col + 3, COLS - 1)
    const depth = irand(1, 2)
    for (let i = 0; i < depth; i += 1) {
      const props = new Map()
      for (let c = 0; c < COLS; c += 1) if (c !== col && c !== detour) props.set(c, chance(0.25) ? 'mart' : 'shop')
      addRow({ surface: 'sidewalk', side: SIDES.strip, surfaces: street(), props })
    }
    addRow({ surface: 'sidewalk', surfaces: street() })
    const toRow = rows.length
    road(2, { ...options, causeName: 'default', skipNear: true })
    flows.push(
      createTurningFlow({
        cols: COLS,
        dice,
        fromRow,
        toRow,
        col,
        speed: (1.9 + difficulty * 1.1) * (rules.speed ?? 1),
        gap: [3.4 - difficulty * 0.6, 7 - difficulty * 1.5],
        kinds: rules.trucks ? ['pickup'] : ['car', 'car', 'pickup'],
        pickupSize: Math.min(1, options.pickupSize),
      }),
    )
  }

  /** One sidewalk, then ten lanes, then one sidewalk, forever. */
  function generateLanesChallenge(index) {
    const difficulty = Math.min(1, index / 90)
    sidewalkRow()
    road(10, {
      speed: 2.3 + difficulty * 2,
      gap: [4 - difficulty * 1.2, 8 - difficulty * 2.4],
      kinds: ['car', 'car', 'car', 'truck', 'pickup'],
      pickupSize: Math.min(3, Math.floor(index / 22)),
      causeName: 'lanes',
    })
  }

  function highway(difficulty, kinds, pickupSize) {
    road(irand(4, 6), tuned({
      speed: 3.8 + difficulty * 1.6,
      gap: [3.8 - difficulty * 0.6, 8 - difficulty * 2],
      kinds,
      pickupSize,
      causeName: 'highway',
    }))
  }

  /** Daily challenges that repeat one kind of block. */
  function generateOnly(kind, index) {
    const difficulty = Math.min(1, index / 55)
    const kinds = ['car', 'car', 'truck', 'pickup']
    if (kind === 'highway') {
      if (chance(0.5)) sidewalkRow()
      else gapRow()
      highway(difficulty, kinds, 1)
    } else if (kind === 'lot') {
      parkingLot(difficulty)
    } else {
      const options = tuned({
        speed: 2.4 + difficulty * 1.6,
        gap: [3.2 - difficulty * 0.8, 6.8 - difficulty * 1.8],
        kinds,
        pickupSize: 1,
        causeName: 'stroad',
      })
      begButtonRoad(options, difficulty)
    }
  }

  function generateEndless(index) {
    const roll = dice.random()
    const difficulty = Math.min(1, index / 55)
    // Every couple of blocks, the trucks get a little bigger.
    const pickupSize = Math.min(3, Math.floor(index / 22))
    const big = Array(1 + pickupSize).fill('pickup')
    const curb = () => (chance(0.5) ? sidewalkRow() : gapRow())
    if (index > 18 && roll < 0.12) {
      curb()
      highway(difficulty, ['car', 'car', 'truck', ...big], pickupSize)
    } else if (roll < 0.28) {
      parkingLot(difficulty)
    } else if (index > 8 && roll < 0.5) {
      const options = tuned({
        speed: 2.6 + difficulty * 1.6,
        gap: [3.2 - difficulty * 0.8, 6.8 - difficulty * 1.8],
        kinds: ['car', 'car', 'truck', 'bus', ...big],
        pickupSize,
        causeName: 'stroad',
      })
      if (chance(0.5)) {
        begButtonRoad(options, difficulty)
      } else {
        curb()
        road(irand(4, index > 30 ? 6 : 5), options)
      }
    } else if (index > 6 && roll < 0.68) {
      turningBlock(
        tuned({
          speed: 2.2 + difficulty * 1.4,
          gap: [3.2 - difficulty * 0.7, 6.8 - difficulty * 1.8],
          kinds: ['car', 'car', 'truck', ...big],
          pickupSize,
        }),
        difficulty,
      )
    } else if (roll < 0.82) {
      sidewalkRow()
      road(2, tuned({
        speed: 1.9 + difficulty * 1.3,
        gap: [3.4 - difficulty * 0.8, 7 - difficulty * 2],
        kinds: ['car', 'car', 'truck', 'pickup'],
        pickupSize,
        causeName: 'default',
      }))
    } else if (roll < 0.92) {
      gapRow()
      grassRow()
    } else {
      grassRow()
      sidewalkRow()
    }
  }

  function generateUntil(target) {
    while (rows.length <= target) {
      const index = rows.length
      if (index < 3) grassRow()
      else if (lanesMode) generateLanesChallenge(index)
      else if (rules.only) generateOnly(rules.only, index)
      else generateEndless(index)
    }
  }

  function backdropRow(index) {
    const props = new Map()
    for (let col = 0; col < COLS; col += 1) {
      const roll = hash(index * 13 + col)
      if (roll < 0.75) props.set(col, roll < 0.25 ? 'house' : 'tree')
    }
    return { surface: 'grass', side: SIDES.grass, props, lanes: 0 }
  }

  function surfaceAt(col, row) {
    return rows[row]?.surfaces?.get(col) ?? rows[row]?.surface
  }

  function showRow(index) {
    const row = rows[index] ?? backdropRow(index)
    const cells = Array.from({ length: COLS }, (_, col) => ({
      surface: row.surfaces?.get(col) ?? row.surface,
      prop: row.props.get(col),
      crosswalk: row.crosswalk && col >= row.crosswalk[0] && col <= row.crosswalk[1],
    }))
    const mesh = createRowMesh({ index, z: 0, cells, side: row.side, lines: row.lines })
    mesh.position.z = -index
    if (row.traffic) {
      skipLane(row.traffic, clock - (row.hiddenAt ?? 0))
      stage.addTraffic(row.traffic, 0, mesh)
    }
    const crossing = crossings.find((item) => item.row === index)
    if (crossing) {
      crossing.mesh = createSignalMesh()
      crossing.mesh.position.set(crossing.post, groundHeight('sidewalk'), 0)
      mesh.add(crossing.mesh)
    }
    stage.scene.add(mesh)
    visible.set(index, mesh)
  }

  function hideRow(index) {
    const mesh = visible.get(index)
    if (rows[index]) rows[index].hiddenAt = clock
    stage.scene.remove(mesh)
    mesh.geometry.dispose()
    visible.delete(index)
  }

  /** How far below the resting row the bottom edge of the screen sits. */
  function rowsBehind() {
    return stage.view.rows * 0.3
  }

  function syncWorld() {
    const first = Math.max(BACKDROP, Math.floor(cameraRow - rowsBehind()) - 4)
    const last = Math.ceil(cameraRow + stage.view.rows * 0.7) + 5
    generateUntil(last)
    visible.forEach((_, index) => {
      if (index < first || index > last) hideRow(index)
    })
    for (let i = first; i <= last; i += 1) if (!visible.has(i)) showRow(i)
    crossings = crossings.filter((crossing) => crossing.end >= first)
    flows = flows.filter((flow) => {
      if (flow.toRow < first) {
        hideFlow(flow)
        return false
      }
      if (!flow.shown && flow.fromRow <= last) {
        updateFlow(flow, clock)
        stage.addTraffic(flow, 0)
        stage.syncFlow(flow)
        flow.shown = true
      }
      return true
    })
  }

  function hideFlow(flow) {
    if (flow.shown) flow.vehicles.forEach((vehicle) => stage.scene.remove(vehicle.mesh))
  }

  function setSignal(crossing, state, time) {
    crossing.state = state
    crossing.time = time
    if (crossing.mesh) crossing.mesh.geometry = signalFace(state === 'clear' ? 'wait' : state)
  }

  /** Hold every lane at the crosswalk, except one driver who is in a hurry. */
  function stopTraffic(crossing, stopped) {
    for (let i = crossing.row + 1; i <= crossing.end; i += 1) {
      const lane = rows[i].traffic
      if (!stopped || i === crossing.runner) lane.stopAt = null
      else lane.stopAt = lane.dir > 0 ? crossing.crosswalk[0] - 0.7 : crossing.crosswalk[1] + 0.7
    }
  }

  function updateCrossing(crossing, dt) {
    if (crossing.state === 'idle') return
    crossing.time -= dt
    if (crossing.time > 0) return
    if (crossing.state === 'wait') {
      stopTraffic(crossing, true)
      setSignal(crossing, 'clear', CLEARANCE)
    } else if (crossing.state === 'clear') {
      setSignal(crossing, 'walk', WALK_SECONDS)
      sfx.walk()
      sfx.honk()
    } else {
      stopTraffic(crossing, false)
      setSignal(crossing, 'idle', 0)
    }
  }

  function pressButton(col, row) {
    const crossing = crossings.find((item) => item.row === row && item.post === col)
    if (crossing?.state !== 'idle') return false
    crossing.asked = true
    setSignal(crossing, 'wait', crossing.wait)
    sfx.button()
    return true
  }

  /** What the crossing you are standing at would like you to know. */
  function signalHud() {
    const crossing = crossings.find((item) => hopper.row >= item.row - 1 && hopper.row <= item.end)
    if (!crossing || gameOver) return null
    const { state, time } = crossing
    // Once you are out on the road, only the walk signal is still useful.
    if (hopper.row > crossing.row && state !== 'walk') return null
    return { state: state === 'clear' ? 'wait' : state, seconds: Math.ceil(state === 'wait' ? time + CLEARANCE : time) }
  }

  /** How far along a daily challenge is, in whatever it counts. */
  function progress() {
    if (!rules.goal) return null
    const { kind, count } = rules.goal
    const done = { ...counts, feet: score * 20 }[kind]
    return { kind, count, done: Math.min(count, done) }
  }

  function win() {
    won = true
    gameOver = true
    stage.burst(hopper.x, 0.4, -hopper.y, '#F5CB55', { count: 18, speed: 3, size: 0.14 })
    sfx.win()
  }

  function hud() {
    return { score: lanesMode ? counts.lanes : score, roads: counts.roads, progress: progress(), distance: score * 20, started, gameOver, won, cause, timeLeft, headline, signal: signalHud(), stats: { ...stats } }
  }

  function end(reason, pose, vehicle) {
    if (gameOver) return
    gameOver = true
    cause = reason
    headline = pickHeadline({ cause, vehicle: vehicle?.kind })
    hopper.dead = pose
    stage.shake(pose === 'hit' ? 0.45 : 0.15)
    if (pose === 'hit') stage.burst(hopper.x, 0.2, -hopper.y, '#F5CB55', { count: 14, speed: 2.6, size: 0.15 })
    sfx.crash()
  }

  function onLand() {
    const landed = rows[hopper.row]
    const surface = surfaceAt(hopper.col, hopper.row)
    stage.burst(hopper.x, groundHeight(surface), -hopper.y, DUST[surface], { count: 4, speed: 1.1, size: 0.09 })
    if (landed.sidewalkGap && !seenGaps.has(hopper.row)) {
      seenGaps.add(hopper.row)
      stats.sidewalkGaps += 1
    }
    if (hopper.row > maxRow) advance(landed)
    const goal = progress()
    if (goal && goal.done >= goal.count) win()
  }

  function advance(landed) {
    maxRow = hopper.row
    score = maxRow - START.row
    // A road only counts once you have made it all the way across.
    const crossed = landed.lanes ? 0 : (rows[hopper.row - 1]?.lanes ?? 0)
    stats.maxLanesCrossed = Math.max(stats.maxLanesCrossed, crossed)
    if (crossed >= 4) stats.trafficSections += 1
    if (crossed && rows[hopper.row - 1].cause === 'highway') counts.highways += 1
    if (landed.lotEnd) counts.lots += 1
    if (crossings.some((item) => item.end === hopper.row - 1 && item.asked)) counts.crossings += 1
    if (landed.lanes) counts.lanes += 1
    if (crossed) counts.roads += 1
  }

  const hopper = createHopper({
    deltas: { forward: [0, 1], backward: [0, -1], left: [-1, 0], right: [1, 0] },
    canStand: (col, row) => col >= 0 && col < COLS && row >= 0 && Boolean(rows[row]) && !rows[row].props.has(col),
    onHop: () => sfx.hop(),
    onBump: (col, row) => {
      if (!pressButton(col, row)) sfx.bump()
    },
    onLand,
  })

  function reset() {
    ;[...visible.keys()].forEach(hideRow)
    flows.forEach(hideFlow)
    flows = []
    crossings = []
    dice = diceFor(seed)('streets')
    clock = 0
    headline = null
    rows = []
    started = false
    gameOver = false
    won = false
    score = 0
    maxRow = START.row
    cameraRow = START.row
    cause = 'default'
    stats = { sidewalkGaps: 0, trafficSections: 0, maxLanesCrossed: 0 }
    seenGaps = new Set()
    counts = { highways: 0, lots: 0, crossings: 0, lanes: 0, roads: 0 }
    timeLeft = timeLimit
    generateUntil(24)
    hopper.reset(START.col, START.row)
    stage.focus.x = (COLS - 1) / 2
    syncWorld()
  }

  function move(direction, options) {
    if (gameOver) return
    if (!started) {
      started = true
      sfx.start()
    }
    hopper.move(direction, options)
  }

  function updatePlay(dt) {
    hopper.update(dt)
    if (gameOver || !started) return
    if (timeLeft != null) {
      timeLeft = Math.max(0, timeLeft - dt)
      if (timeLeft <= 0) {
        end('late', 'fall')
        return
      }
    }
    // Waiting for a walk signal is slow enough without the camera hurrying you.
    const waiting = crossings.some((item) => item.row === hopper.row && item.state !== 'idle')
    const creep = lanesMode ? 0.25 : (0.4 + Math.min(0.4, maxRow / 175)) * (rules.hurry ?? 1)
    cameraRow += dt * creep * (waiting ? 0.5 : 1)
    if (cameraRow < maxRow) cameraRow += (maxRow - cameraRow) * Math.min(1, dt * 4.5)
    const row = rows[Math.round(hopper.y)]
    const hit = row?.traffic && laneHits(row.traffic, hopper.x)
    const turned = hit ? null : flows.map((flow) => flowHits(flow, hopper.x, hopper.y)).find(Boolean)
    if (hit) {
      const legal = crossings.some((item) => item.state === 'walk' && hopper.y > item.row && hopper.y <= item.end + 0.5)
      end(legal ? 'signal' : row.cause, 'hit', hit)
    } else if (turned) end('turn', 'hit', turned)
    else if (hopper.row < cameraRow - rowsBehind() + 0.6) end('behind', 'fall')
  }

  function groundUnderPlayer() {
    const a = groundHeight(surfaceAt(Math.floor(hopper.x), Math.floor(hopper.y)))
    const b = groundHeight(surfaceAt(Math.ceil(hopper.x), Math.ceil(hopper.y)))
    return a + (b - a) * Math.max(hopper.x % 1, hopper.y % 1)
  }

  function updateTraffic(dt) {
    clock += dt
    crossings.forEach((crossing) => updateCrossing(crossing, dt))
    flows.forEach((flow) => {
      if (!flow.shown) return
      updateFlow(flow, dt)
      stage.syncFlow(flow)
    })
    visible.forEach((_, index) => {
      const traffic = rows[index]?.traffic
      if (!traffic) return
      updateLane(traffic, dt)
      stage.syncTraffic(traffic)
    })
  }

  function step(dt) {
    // A fixed run starts from the same moment, however long you read the rules.
    if (started || seed == null || preview) updateTraffic(dt)
    if (touring) {
      cameraRow += dt * TOUR_SPEED
      if (cameraRow > TOUR_ROWS) reset()
    }
    if (!gameOver) updatePlay(dt)
    syncWorld()
    stage.focus.z = -(cameraRow + stage.view.rows * 0.2)
    const centre = (COLS - 1) / 2
    const targetX = centre + (hopper.x - centre) * 0.6
    stage.focus.x += (targetX - stage.focus.x) * Math.min(1, dt * 5)
    stage.posePlayer(hopper, -hopper.y, -hopper.nudge.y, groundUnderPlayer(), dt)
    stage.render(dt)
  }

  reset()
  const stop = runLoop(step)

  return {
    move,
    // Tap or Space hops forward, like the game this one is named after.
    action: () => move('forward'),
    reset,
    getHud: hud,
    destroy() {
      stop()
      ;[...visible.keys()].forEach(hideRow)
      stage.destroy()
    },
  }
}
