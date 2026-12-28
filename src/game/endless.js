import { sfx } from '../lib/audio.js'
import { createHopper } from './hopper.js'
import { createRowMesh, groundHeight, hash } from './models.js'
import { createStage, runLoop } from './stage.js'
import { createLane, laneDirection, laneHits, laneLines, pick, rand, updateLane } from './traffic.js'

const COLS = 11
const START = { col: 5, row: 1 }
// Rows of scenery behind the start, so the world does not end at the camera.
const BACKDROP = -14
const DUST = { grass: '#8CC265', dirt: '#A0865F', sidewalk: '#D9D3C5', road: '#8A909C', parking: '#8A909C' }

const SIDES = {
  grass: { surface: 'grass', props: ['tree', 'tree', 'house', 'bush'], density: 0.6 },
  sidewalk: { surface: 'sidewalk' },
  dirt: { surface: 'dirt', props: ['rock', 'bush'], density: 0.3 },
  road: { surface: 'road' },
  parking: { surface: 'parking', props: ['parked'], density: 0.6 },
  strip: { surface: 'sidewalk', props: ['shop', 'mart'], density: 0.85 },
}

function irand(min, max) {
  return Math.floor(rand(min, max + 1))
}

/** Pick obstacle columns, always leaving keepClear open so a route exists. */
function obstacles(count, props, keepClear = [5]) {
  const placed = new Map()
  for (let guard = 0; placed.size < count && guard < 40; guard += 1) {
    const col = irand(0, COLS - 1)
    if (!keepClear.includes(col)) placed.set(col, pick(props))
  }
  return placed
}

export function createEndlessGame(canvas, { challenge = null, timeLimit = null } = {}) {
  const lanesMode = challenge === 'lanes'
  const stage = createStage(canvas)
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
  let timeLeft = timeLimit

  function addRow(row) {
    rows.push({ side: SIDES[row.surface], props: new Map(), lanes: 0, ...row })
  }

  function grassRow() {
    const props = obstacles(irand(2, 4), ['tree', 'tree', 'bush'])
    if (Math.random() < 0.6) props.set(0, 'house')
    if (Math.random() < 0.6) props.set(COLS - 1, 'house')
    addRow({ surface: 'grass', props })
  }

  function sidewalkRow() {
    addRow({ surface: 'sidewalk' })
  }

  function gapRow() {
    const props = obstacles(irand(0, 2), ['rock', 'bush'])
    if (Math.random() < 0.5) props.set(pick([0, 2, 8, 10]), 'endSign')
    addRow({ surface: 'dirt', props, sidewalkGap: true })
  }

  function road(lanes, { speed, gap, kinds, causeName, crosswalk = false }) {
    for (let i = 0; i < lanes; i += 1) {
      addRow({
        surface: 'road',
        lanes,
        crosswalk,
        cause: causeName,
        lines: laneLines(i, lanes),
        traffic: createLane({
          cols: COLS,
          speed: speed * rand(0.85, 1.2),
          dir: laneDirection(i, lanes),
          gap,
          kinds,
        }),
      })
    }
  }

  function parkingLot() {
    sidewalkRow()
    for (let i = 0; i < 4; i += 1) {
      if (i % 2 === 0) {
        const props = new Map()
        for (let col = 0; col < COLS; col += 1) {
          if (col !== 5 && Math.random() < 0.42) props.set(col, 'parked')
        }
        addRow({ surface: 'parking', props })
      } else {
        // Aisles stay free of parked cars: moving cars use them.
        addRow({
          surface: 'road',
          side: SIDES.road,
          lanes: 1,
          cause: 'parking',
          traffic: createLane({ cols: COLS, speed: 1.7, dir: pick([1, -1]), gap: [4, 9], kinds: ['car'] }),
        })
      }
    }
    addRow({ surface: 'sidewalk', side: SIDES.strip, props: obstacles(4, ['shop', 'mart'], [4, 5, 6]) })
  }

  function generateLanesChallenge(index) {
    const wave = Math.min(10, 2 + Math.floor((index - 3) / 4) * 2)
    if (Math.random() < 0.45) sidewalkRow()
    else gapRow()
    road(wave, {
      speed: 2.2 + wave * 0.14,
      gap: [3.2, 6.5],
      kinds: ['car', 'car', 'truck', 'bus'],
      causeName: wave >= 8 ? 'lanes' : 'stroad',
    })
    sidewalkRow()
  }

  function generateEndless(index) {
    const roll = Math.random()
    const difficulty = Math.min(1, index / 120)
    const curb = () => (Math.random() < 0.5 ? sidewalkRow() : gapRow())
    if (index > 18 && roll < 0.12) {
      curb()
      road(irand(4, 6), {
        speed: 3.6 + difficulty * 1.4,
        gap: [4, 8],
        kinds: ['car', 'car', 'truck', 'bus'],
        causeName: 'highway',
      })
    } else if (roll < 0.28) {
      parkingLot()
    } else if (index > 10 && roll < 0.46) {
      curb()
      road(irand(4, index > 40 ? 6 : 5), {
        speed: 2.4 + difficulty * 1.3,
        gap: [3.4 - difficulty * 0.6, 7],
        kinds: ['car', 'car', 'truck', 'bus'],
        causeName: 'stroad',
      })
    } else if (index > 6 && roll < 0.6) {
      curb()
      road(irand(3, 4), {
        speed: 2.1 + difficulty,
        gap: [3.4 - difficulty * 0.6, 7],
        kinds: ['car', 'car', 'truck'],
        causeName: 'intersection',
        crosswalk: true,
      })
    } else if (roll < 0.78) {
      sidewalkRow()
      road(2, {
        speed: 1.7 + difficulty,
        gap: [3.6 - difficulty * 0.6, 7.5],
        kinds: ['car', 'car', 'truck'],
        causeName: 'default',
      })
    } else if (roll < 0.9) {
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

  function showRow(index) {
    const row = rows[index] ?? backdropRow(index)
    const cells = Array.from({ length: COLS }, (_, col) => ({
      surface: row.surface,
      prop: row.props.get(col),
      crosswalk: row.crosswalk && col >= 4 && col <= 6,
    }))
    const mesh = createRowMesh({ index, z: 0, cells, side: row.side, lines: row.lines })
    mesh.position.z = -index
    if (row.traffic) stage.addTraffic(row.traffic, 0, mesh)
    stage.scene.add(mesh)
    visible.set(index, mesh)
  }

  function hideRow(index) {
    const mesh = visible.get(index)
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
  }

  function hud() {
    return { score, distance: score * 20, started, gameOver, won, cause, timeLeft, stats: { ...stats } }
  }

  function end(reason, pose) {
    if (gameOver) return
    gameOver = true
    cause = reason
    hopper.dead = pose
    stage.shake(pose === 'hit' ? 0.45 : 0.15)
    if (pose === 'hit') stage.burst(hopper.x, 0.2, -hopper.y, '#F5CB55', { count: 14, speed: 2.6, size: 0.15 })
    sfx.crash()
  }

  function onLand() {
    const landed = rows[hopper.row]
    stage.burst(hopper.x, groundHeight(landed.surface), -hopper.y, DUST[landed.surface], { count: 4, speed: 1.1, size: 0.09 })
    if (landed.sidewalkGap && !seenGaps.has(hopper.row)) {
      seenGaps.add(hopper.row)
      stats.sidewalkGaps += 1
    }
    if (hopper.row <= maxRow) return
    maxRow = hopper.row
    score = maxRow - START.row
    // A road only counts once you have made it all the way across.
    const crossed = landed.lanes ? 0 : (rows[hopper.row - 1]?.lanes ?? 0)
    stats.maxLanesCrossed = Math.max(stats.maxLanesCrossed, crossed)
    if (crossed >= 4) stats.trafficSections += 1
    if (lanesMode && crossed >= 10) {
      won = true
      gameOver = true
      stage.burst(hopper.x, 0.4, -hopper.y, '#F5CB55', { count: 18, speed: 3, size: 0.14 })
      sfx.win()
    }
  }

  const hopper = createHopper({
    deltas: { forward: [0, 1], backward: [0, -1], left: [-1, 0], right: [1, 0] },
    canStand: (col, row) => col >= 0 && col < COLS && row >= 0 && Boolean(rows[row]) && !rows[row].props.has(col),
    onHop: () => sfx.hop(),
    onBump: () => sfx.bump(),
    onLand,
  })

  function reset() {
    ;[...visible.keys()].forEach(hideRow)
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
        end('lanes', 'fall')
        return
      }
    }
    cameraRow += dt * (lanesMode ? 0.25 : 0.35 + Math.min(0.45, maxRow / 250))
    if (cameraRow < maxRow) cameraRow += (maxRow - cameraRow) * Math.min(1, dt * 4.5)
    const row = rows[Math.round(hopper.y)]
    if (row?.traffic && laneHits(row.traffic, hopper.x)) end(row.cause, 'hit')
    else if (hopper.row < cameraRow - rowsBehind() + 0.6) end('behind', 'fall')
  }

  function groundUnderPlayer() {
    const near = Math.floor(hopper.y)
    const t = hopper.y - near
    const a = groundHeight(rows[near]?.surface)
    const b = groundHeight(rows[near + 1]?.surface)
    return a + (b - a) * t
  }

  function step(dt) {
    visible.forEach((_, index) => {
      const traffic = rows[index]?.traffic
      if (!traffic) return
      updateLane(traffic, dt)
      stage.syncTraffic(traffic)
    })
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
