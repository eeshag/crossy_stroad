import { STREETS } from '../data/streets.js'
import { createHopper } from './hopper.js'
import { createGoalMesh, createRowMesh, groundHeight } from './models.js'
import { createStage, runLoop } from './stage.js'
import { FEET_PER_TILE, findWalk, readStreet } from './streetMap.js'
import { createLane, laneDirection, laneHits, laneLines, updateLane } from './traffic.js'

const FILLER = 12
const STEP_PAUSE = 0.17
const DELTAS = { forward: [0, 1], backward: [0, -1], left: [-1, 0], right: [1, 0] }

/** What a row looks like past both ends of the map. */
function sideOf({ line, cells, traffic }) {
  if (traffic) return { surface: 'road' }
  if (/[SM]/.test(line) && !line.includes('H')) return { surface: 'sidewalk', props: ['shop'], density: 1 }
  if (line.includes('f')) return { surface: 'grass', props: ['fence'], density: 1 }
  const { surface } = cells[0]
  if (surface === 'parking') return { surface, props: ['parked'], density: /C/.test(line) ? 0.65 : 0 }
  if (surface === 'grass') return { surface, props: line.includes('H') ? ['house', 'tree'] : ['tree', 'bush'], density: 0.6 }
  return { surface }
}

function fillerRow(row, cols) {
  const cells = Array.from({ length: cols }, (_, col) => ({
    surface: 'grass',
    prop: (col * 5 + row * 3 + 90) % 7 < 3 ? (col % 3 ? 'tree' : 'house') : undefined,
  }))
  return createRowMesh({ index: row + 40, z: 0, cells, side: { surface: 'grass', props: ['tree', 'house', 'bush'], density: 0.6 } })
}

/**
 * A model street with somebody trying to walk down it. show(id, proposed)
 * swaps in a street; onReport gets { feet, busSeconds, hits } as things change.
 */
export function createDiorama(canvas, { onReport }) {
  const stage = createStage(canvas, { minHeight: 12.6, minWidth: 12.6, maxWidth: 24 })
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const goalMesh = createGoalMesh()
  goalMesh.visible = false
  stage.scene.add(goalMesh)

  let street = null
  let strips = []
  let lanes = []
  let walk = []
  let step = 0
  let pause = 0
  let away = 0
  let clock = 0
  let report = {}

  const hopper = createHopper({
    deltas: DELTAS,
    canStand: (col, row) => Boolean(street?.rows[row]?.cells[col]) && !street.rows[row].cells[col].prop,
  })

  function clear() {
    strips.forEach((mesh) => {
      stage.scene.remove(mesh)
      mesh.geometry.dispose()
    })
    lanes.forEach(({ lane }) => lane.vehicles.forEach(({ mesh }) => stage.scene.remove(mesh)))
    strips = []
    lanes = []
  }

  function restart() {
    hopper.reset(street.start.col, street.start.row)
    step = 0
    pause = 0.7
    away = 0
  }

  function tell(change) {
    report = { ...report, ...change }
    onReport(report)
  }

  function addTraffic(plan) {
    const { rows, cols } = street
    let first = -1
    rows.forEach((info, row) => {
      if (!info.traffic) return
      if (!rows[row - 1]?.traffic) first = row
      let count = 1
      while (rows[first + count]?.traffic) count += 1
      const index = row - first
      const isBus = Boolean(plan.busGap) && index === 0
      const lane = createLane({
        cols,
        speed: (plan.speed ?? 2.6) * (0.94 + index * 0.04),
        dir: laneDirection(index, count),
        gap: isBus ? [plan.busGap, plan.busGap] : (plan.gap ?? [2.4, 5.5]),
        kinds: isBus ? ['bus'] : ['car', 'car', 'pickup', 'truck'],
        pickupSize: 1,
      })
      stage.addTraffic(lane, -row)
      lanes.push({ lane, row, isBus, crosswalk: info.crosswalk })
    })
  }

  function linesFor(row) {
    const { rows } = street
    if (!rows[row]?.traffic) return {}
    let first = row
    while (rows[first - 1]?.traffic) first -= 1
    let count = row - first + 1
    while (rows[first + count]?.traffic) count += 1
    return laneLines(row - first, count)
  }

  function show(id, proposed) {
    const plan = STREETS[id][proposed ? 'proposed' : 'now']
    clear()
    street = readStreet(plan.map)
    const { rows, cols, goal } = street
    for (let row = -FILLER; row < rows.length + FILLER; row += 1) {
      const info = rows[row]
      const mesh = info
        ? createRowMesh({ index: row + 40, z: 0, cells: info.cells, side: sideOf(info), lines: linesFor(row) })
        : fillerRow(row, cols)
      mesh.position.z = -row
      stage.scene.add(mesh)
      strips.push(mesh)
    }
    addTraffic(plan)
    walk = findWalk(street) ?? []
    goalMesh.visible = Boolean(goal)
    if (goal) goalMesh.position.set(goal.col, 0.1, -goal.row)
    stage.focus.x = (cols - 1) / 2
    stage.focus.z = -(rows.length - 1) / 2
    restart()
    if (!calm) canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' })
    const bus = lanes.find(({ isBus }) => isBus)?.lane
    report = {}
    tell({
      feet: walk.length * FEET_PER_TILE,
      busSeconds: bus ? Math.round(bus.loop / bus.vehicles.length / bus.speed) : null,
      hits: 0,
    })
  }

  /** Is there time to stand in this cell before a car gets there? */
  function isClear({ col, row }) {
    const traffic = lanes.find((entry) => entry.row === row)
    if (!traffic) return true
    const { vehicles, dir, speed, stopAt } = traffic.lane
    return vehicles.every(({ x, w }) => {
      const ahead = (col - x) * dir
      // A car that has stopped at the crosswalk is waiting for us.
      const toLine = stopAt == null ? Infinity : (stopAt - x) * dir - w / 2
      if (toLine > -0.1 && toLine < 0.12) return true
      return ahead < -(w / 2 + 0.25) || ahead > w / 2 + 0.3 + speed * 0.42
    })
  }

  function hopTo({ col, row }) {
    hopper.move(Object.keys(DELTAS).find((name) => DELTAS[name][0] === col - hopper.col && DELTAS[name][1] === row - hopper.row))
    pause = STEP_PAUSE
  }

  function walkOn(dt) {
    pause -= dt
    if (pause > 0 || hopper.isHopping()) return
    if (step >= walk.length) {
      restart()
      return
    }
    const next = walk[step]
    if (!isClear(next)) {
      // Caught between lanes with a car coming: back up if that is any better.
      const back = walk[step - 2] ?? street.start
      if (step > 0 && !isClear(hopper) && isClear(back)) {
        hopTo(back)
        step -= 1
      }
      return
    }
    hopTo(next)
    step += 1
    if (step === walk.length) {
      stage.burst(next.col, 0.6, -next.row, '#FFD23F', { count: 10, speed: 2 })
      pause = 1.6
    }
  }

  /** At the bus stop: shuffle about, then get on whatever turns up. */
  function waitForBus(dt) {
    if (away > 0) {
      away -= dt
      if (away <= 0) restart()
      return
    }
    pause -= dt
    if (pause <= 0) {
      hopper.move(hopper.col === street.start.col ? 'left' : 'right')
      pause = 0.8 + Math.random() * 1.6
    }
    const bus = lanes.find(({ isBus }) => isBus).lane.vehicles.some(({ x }) => Math.abs(x - hopper.x) < 0.3)
    if (bus) away = 1.4
  }

  function yieldToWalker() {
    lanes.forEach(({ lane, row, crosswalk }) => {
      if (crosswalk < 0) return
      const near = Math.abs(hopper.x - crosswalk) < 0.6 && hopper.y > row - 3 && hopper.y < row + 0.9
      lane.stopAt = near && step < walk.length ? crosswalk - lane.dir * 0.8 : null
    })
  }

  function checkHit() {
    const traffic = lanes.find(({ row }) => row === Math.round(hopper.y))
    if (!traffic || !laneHits(traffic.lane, hopper.x)) return
    hopper.dead = 'hit'
    pause = 1.3
    stage.burst(hopper.x, 0.2, -hopper.y, '#F5CB55', { count: 8, speed: 2.2 })
    tell({ hits: report.hits + 1 })
  }

  const stop = runLoop((dt) => {
    if (!street) return
    clock += dt
    yieldToWalker()
    lanes.forEach(({ lane }) => {
      updateLane(lane, dt)
      stage.syncTraffic(lane)
    })
    if (hopper.dead) {
      pause -= dt
      if (pause <= 0) restart()
    } else {
      if (walk.length) walkOn(dt)
      else waitForBus(dt)
      hopper.update(dt)
      checkHit()
    }
    goalMesh.position.y = 0.12 + Math.sin(clock * 3) * 0.06
    goalMesh.rotation.y += dt * 1.4
    const surface = street.rows[Math.round(hopper.y)]?.cells[Math.round(hopper.x)]?.surface
    // Passengers are out of sight until the bus has gone.
    const ground = away > 0 ? -20 : groundHeight(surface)
    stage.posePlayer(hopper, -hopper.y, -hopper.nudge.y, ground, dt)
    stage.render(dt)
  })

  return {
    show,
    destroy() {
      stop()
      clear()
      goalMesh.geometry.dispose()
      stage.destroy()
    },
  }
}
