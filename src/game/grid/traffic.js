import { looseDice } from '../../lib/dice.js'
import { CAR_COLORS, vehicleWidth } from '../models.js'
import { PERIOD, ROAD, noise } from './city.js'

/*
 * Lanes are stored by axis and index, and each car's progress `u` always
 * increases in its direction of travel. Along u, an intersection starts at
 * `edge` and is BOX tiles long, with a crosswalk just before and after it.
 */
const BOX = ROAD
const HALF = ROAD / 2
const STOP_BEFORE = 1.2
const HOLD_BEFORE = 0.15
const BUMPER_GAP = 0.45
// How sharply cars turn, and how far into the intersection their new lane is.
const TURNS = {
  right: { radius: 0.6, across: 0.5, chance: 0.75 },
  left: { radius: 3, across: HALF + 0.5, chance: 0.7 },
}
const arcLength = (side) => (Math.PI / 2) * TURNS[side].radius
const GREEN = 4.6
// Cars treat yellow as a suggestion to hurry.
const CLEARANCE = 0.8
// Push-button crossings: everyone stops, then you get this long to cross.
const BUTTON_CLEAR = 1.3
const BUTTON_WALK = 2
const BUTTON_AFTER = 0.5
const BUTTON_HOLD = BUTTON_CLEAR + BUTTON_WALK + BUTTON_AFTER
// The walk signal starts flashing this long before the parallel green ends.
const FLASH = 2.2
const CYCLE = (GREEN + CLEARANCE) * 2
// Cars exist within REACH tiles of the player; that is well off screen.
const REACH = 38

const directionOf = (axis, index) => {
  const lane = ((index % PERIOD) + PERIOD) % PERIOD
  // Drive on the right: eastbound is the south half, northbound the east half.
  return axis === 'h' ? (lane < HALF ? 1 : -1) : lane < HALF ? -1 : 1
}
/** The only turn allowed from each lane: outer right, inner left. */
const turnFrom = (index) => {
  const lane = ((index % PERIOD) + PERIOD) % PERIOD
  if (lane === 0 || lane === ROAD - 1) return 'right'
  return lane === HALF - 1 || lane === HALF ? 'left' : null
}
const edgeBase = (dir) => (dir > 0 ? -0.5 : 0.5 - ROAD)
const nextEdge = (dir, u) => edgeBase(dir) + Math.ceil((u - edgeBase(dir)) / PERIOD) * PERIOD
/** Lowest road tile of the intersection whose near edge is at `edge`. */
const originOf = (dir, edge) => Math.round(dir > 0 ? edge + 0.5 : -(edge + ROAD - 0.5))
const roadStart = (index) => Math.floor(index / PERIOD) * PERIOD
const HEADING = { h: { 1: 0, '-1': Math.PI }, v: { 1: Math.PI / 2, '-1': -Math.PI / 2 } }

export function createGridTraffic({ seed, city, dice = () => looseDice, onAdd, onRemove, onWalk }) {
  const lanes = new Map()
  // Push-button intersections, by origin: when each was pressed, and the holds
  // that led to. Worked out from the presses alone, so that everyone in a race
  // agrees, however late they hear about one.
  const buttons = new Map()
  let clock = 0
  let settings = { speed: 2.6, density: 1.3, pickupSize: 0 }
  // Cars past the stop line at each intersection, as { car, lane, edge }.
  let boxes = new Map()

  /** The hold that is on right now, if any. */
  const holdAt = (button) => button?.holds.find(({ start }) => clock >= start && clock < start + BUTTON_HOLD)
  /** The press that is waiting for the lights to change, if any. */
  const waitingAt = (button) => button?.holds.find(({ at, start }) => clock >= at && clock < start)
  const offsetOf = (x, y) => noise(x, y, 5, seed) * CYCLE

  function localTime(x, y) {
    const holds = buttons.get(`${x},${y}`)?.holds ?? []
    const held = holds.reduce((sum, { start }) => sum + Math.min(BUTTON_HOLD, Math.max(0, clock - start)), 0)
    return clock + offsetOf(x, y) - held
  }

  /** Requests are served when the lights would next have changed. */
  function planHolds(button) {
    const half = CYCLE / 2
    let busy = -1
    button.holds = []
    button.presses.sort((a, b) => a - b)
    button.presses.forEach((at) => {
      if (at < busy) return
      const local = at + offsetOf(button.x, button.y) - button.holds.length * BUTTON_HOLD
      const start = at + (Math.floor(local / half) + 1) * half - local
      busy = start + BUTTON_HOLD
      button.holds.push({ at, start })
    })
  }

  function announceWalks(dt) {
    buttons.forEach(({ holds }) => {
      if (holds.some(({ start }) => clock >= start + BUTTON_CLEAR && clock - dt < start + BUTTON_CLEAR)) onWalk?.()
    })
  }

  /** Signal state for the intersection whose lowest road tile is x, y. */
  function signalAt(x, y) {
    const hold = holdAt(buttons.get(`${x},${y}`))
    if (hold) {
      const walkLeft = hold.start + BUTTON_HOLD - clock - BUTTON_AFTER
      const walk = walkLeft > 0 && walkLeft <= BUTTON_WALK
      return { axis: null, yellow: true, flashing: false, walk, walkLeft }
    }
    const half = CYCLE / 2
    const t = localTime(x, y) % CYCLE
    const axis = t < half ? 'h' : 'v'
    const left = GREEN - (t % half)
    return { axis, yellow: left <= 0, flashing: left > 0 && left < FLASH }
  }

  /** 'h', 'v', or null while the light is yellow. */
  function greenAxis(x, y) {
    const { axis, yellow } = signalAt(x, y)
    return yellow ? null : axis
  }

  function boxOf(lane, edge) {
    const along = originOf(lane.dir, edge)
    const across = roadStart(lane.index)
    return lane.axis === 'h' ? [along, across] : [across, along]
  }

  function laneFor(axis, index) {
    const key = `${axis}${index}`
    if (!lanes.has(key)) lanes.set(key, { axis, index, dir: directionOf(axis, index), dice: dice(key), cars: [], exits: [], filled: new Set(), wait: 0 })
    return lanes.get(key)
  }

  function setPose(lane, car) {
    if (car.arc) {
      const { radius } = TURNS[car.arc.side]
      const bend = car.arc.side === 'right' ? 1 : -1
      const a = (car.u - car.arc.from) / radius
      if (a < Math.PI / 2) {
        const { x, y, heading } = car.arc
        const ahead = Math.sin(a) * radius
        const right = (1 - Math.cos(a)) * radius * bend
        car.x = x + Math.cos(heading) * ahead + Math.sin(heading) * right
        car.y = y + Math.sin(heading) * ahead - Math.cos(heading) * right
        car.heading = heading - a * bend
        return
      }
      car.arc = null
    }
    const along = car.u * lane.dir
    car.x = lane.axis === 'h' ? along : lane.index
    car.y = lane.axis === 'h' ? lane.index : along
    car.heading = HEADING[lane.axis][lane.dir]
  }

  function insert(lane, car) {
    const at = lane.cars.findIndex((other) => other.u > car.u)
    lane.cars.splice(at < 0 ? lane.cars.length : at, 0, car)
  }

  function planTurn(lane, car) {
    car.turnAt = null
    car.side = turnFrom(lane.index)
    if (car.side && (car.kind === 'car' || car.kind === 'pickup') && lane.dice.random() < TURNS[car.side].chance) {
      car.turnAt = nextEdge(lane.dir, car.u + car.w / 2)
    }
  }

  function spawn(lane, u) {
    const kind = lane.dice.pick(['car', 'car', 'car', 'pickup', 'truck', 'bus'])
    const size = kind === 'pickup' ? settings.pickupSize : 0
    const car = { kind, size, w: vehicleWidth(kind, size), dir: 1, color: lane.dice.pick(CAR_COLORS), u, v: settings.speed }
    // Keep the rear bumper where the caller asked for it.
    car.u += car.w / 2
    planTurn(lane, car)
    insert(lane, car)
    setPose(lane, car)
    onAdd(car)
    return car
  }

  function remove(lane, car) {
    lane.cars.splice(lane.cars.indexOf(car), 1)
    onRemove(car)
  }

  /** Cars only ever appear mid-block, never inside an intersection. */
  function populate(lane, centre) {
    const low = centre * lane.dir - REACH
    const high = centre * lane.dir + REACH
    lane.cars.filter((car) => car.u < low - 4 || car.u > high + 4).forEach((car) => remove(lane, car))
    const segments = new Set()
    for (let edge = nextEdge(lane.dir, low); edge + PERIOD < high; edge += PERIOD) segments.add(edge)
    segments.forEach((edge) => {
      if (lane.filled.has(edge)) return
      const start = edge + BOX + 1.1
      const end = edge + PERIOD - STOP_BEFORE
      if (lane.cars.some((car) => car.u > start - 3 && car.u < end + 3)) return
      let u = start + lane.dice.rand(0, 3)
      for (let i = 0; i < 4 && u < end - 2.8; i += 1) {
        if (lane.dice.random() < settings.density / 2.2) u += spawn(lane, u).w
        u += lane.dice.rand(0.8, 2.6)
      }
    })
    lane.filled = segments
  }

  /** Keep a steady supply entering from the upstream end. */
  function feed(lane, dt) {
    lane.wait -= dt
    if (lane.wait > 0 || !lane.filled.size || lane.exits.length) return
    const start = Math.min(...lane.filled) + BOX + 1.1
    const first = lane.cars.find((car) => car.u + car.w / 2 > start - 0.5)
    if (first && first.u - first.w / 2 < start + 3.6) return
    spawn(lane, start)
    lane.wait = lane.dice.rand(1.4, 4.6) / settings.density
  }

  /** Room left in the block after `edge`, if everyone in it had to stop. */
  function roomAfter(lane, edge) {
    const end = edge + PERIOD - STOP_BEFORE
    let room = end - (edge + BOX + 1)
    lane.cars.forEach((car) => {
      if (car.u + car.w / 2 > edge - STOP_BEFORE + 0.1 && car.u + car.w / 2 <= end + 0.1) room -= car.w + BUMPER_GAP
    })
    return room
  }

  function turnTarget(lane, edge, side) {
    const [x, y] = boxOf(lane, edge)
    const forward = lane.dir > 0
    if (side === 'right') {
      if (lane.axis === 'h') return laneFor('v', forward ? x : x + ROAD - 1)
      return laneFor('h', forward ? y : y + ROAD - 1)
    }
    if (lane.axis === 'h') return laneFor('v', forward ? x + HALF : x + HALF - 1)
    return laneFor('h', forward ? y + HALF : y + HALF - 1)
  }

  /** Where a turning car joins its new lane, as progress along that lane. */
  function mergePoint(lane, target, side) {
    return lane.index * target.dir + TURNS[side].radius - arcLength(side)
  }

  function canMerge(lane, car, edge) {
    const target = turnTarget(lane, edge, car.side)
    const at = mergePoint(lane, target, car.side)
    const behind = car.side === 'right' ? 3 : 1.2
    const clear = target.cars.every((other) => {
      const gap = Math.abs(other.u - at) - (other.w + car.w) / 2
      return gap > (other.u > at ? 1.3 : behind)
    })
    return clear && roomAfter(target, nextEdge(target.dir, at - BOX)) > car.w + 0.6
  }

  /** Would this car, going straight, cut across something in the box? */
  function straightConflict(lane, other) {
    if (other.lane.axis === lane.axis) {
      return other.lane.dir !== lane.dir && other.car.turnAt === other.edge && other.car.side === 'left'
    }
    // Cross traffic only matters until its rear bumper clears our lane.
    return other.car.u - other.car.w / 2 < lane.index * other.lane.dir + 0.65
  }

  /** Left turns wait for cross traffic and oncoming cars already moving. */
  function leftConflict(lane, other) {
    if (other.lane.axis === lane.axis) {
      if (other.lane.dir === lane.dir || (other.car.turnAt != null && other.car.side === 'right')) return false
    }
    return other.car.u - other.car.w / 2 < other.edge + BOX
  }

  function mayEnter(lane, car, edge) {
    const turning = car.turnAt === edge
    // Right on red: only other cars are worth stopping for.
    if (turning && car.side === 'right') return canMerge(lane, car, edge)
    const [x, y] = boxOf(lane, edge)
    if (signalAt(x, y).axis !== lane.axis) return false
    const inBox = boxes.get(`${x},${y}`) ?? []
    if (turning) return !inBox.some((other) => leftConflict(lane, other)) && canMerge(lane, car, edge)
    return !inBox.some((other) => straightConflict(lane, other)) && roomAfter(lane, edge) > car.w + 2
  }

  function enterBox(lane, car, edge) {
    const key = boxOf(lane, edge).join()
    if (!boxes.has(key)) boxes.set(key, [])
    if (!boxes.get(key).some((other) => other.car === car)) boxes.get(key).push({ car, lane, edge })
  }

  function speedOf(lane, car, ahead) {
    let v = settings.speed
    if (ahead) v = Math.min(v, Math.max(0, ahead.u - car.u - (ahead.w + car.w) / 2 - BUMPER_GAP) * 6)
    // Wait behind anyone still swinging into a driveway.
    lane.exits.forEach((other) => {
      const at = other.x * lane.dir
      if (at > car.u) v = Math.min(v, Math.max(0, at - car.u - (other.w + car.w) / 2 - BUMPER_GAP) * 6)
    })
    const front = car.u + car.w / 2
    const edge = nextEdge(lane.dir, front + STOP_BEFORE - 0.1)
    const toLine = edge - STOP_BEFORE - front
    if (toLine < 3) {
      if (!mayEnter(lane, car, edge)) v = Math.min(v, Math.max(0, toLine) * 5)
      // Claim the intersection now, so two cars cannot both take it this frame.
      else if (toLine < 0.25 && !(car.turnAt === edge && car.side === 'right')) enterBox(lane, car, edge)
    }
    if (car.turnAt != null && front > car.turnAt - STOP_BEFORE + 0.1) {
      if (car.side === 'right') {
        // Past the line and creeping over the crosswalk, looking left.
        const toHold = car.turnAt - HOLD_BEFORE - front
        if (toHold >= -0.02 && !canMerge(lane, car, car.turnAt)) v = Math.min(v, Math.max(0, toHold) * 5)
      }
      v = Math.min(v, settings.speed * 0.85)
    }
    return v
  }

  function joinPoint(lane, x) {
    return x * lane.dir + TURNS.right.radius - arcLength('right')
  }

  function finishTurn(lane, car) {
    const target = turnTarget(lane, car.turnAt, car.side)
    lane.cars.splice(lane.cars.indexOf(car), 1)
    const from = mergePoint(lane, target, car.side)
    car.arc = { x: car.x, y: car.y, heading: car.heading, from, side: car.side }
    car.u = from
    car.turned = true
    car.turnAt = null
    insert(target, car)
  }

  function countBoxes() {
    boxes = new Map()
    lanes.forEach((lane) => {
      lane.cars.forEach((car) => {
        const edge = nextEdge(lane.dir, car.u - car.w / 2 - BOX)
        const front = car.u + car.w / 2
        // A car waiting to turn right has not taken the intersection yet.
        const from = car.turnAt === edge && car.side === 'right' ? edge : edge - STOP_BEFORE + 0.1
        if (front > from && car.u - car.w / 2 < edge + BOX) enterBox(lane, car, edge)
      })
    })
  }

  function syncLanes(x, y) {
    const wanted = new Set()
    ;[['h', y], ['v', x]].forEach(([axis, centre]) => {
      for (let road = roadStart(centre - REACH + 4); road <= centre + REACH - 4; road += PERIOD) {
        for (let i = 0; i < ROAD; i += 1) wanted.add(`${axis}${road + i}`)
      }
    })
    lanes.forEach((lane, key) => {
      if (wanted.has(key)) return
      lane.cars.forEach(onRemove)
      lanes.delete(key)
    })
    wanted.forEach((key) => {
      const lane = laneFor(key[0], Number(key.slice(1)))
      populate(lane, lane.axis === 'h' ? x : y)
    })
  }

  function forEachCar(visit) {
    lanes.forEach((lane) => lane.cars.forEach((car) => visit(car, lane)))
  }

  return {
    greenAxis,
    signalAt,
    forEachCar,

    hasButton: (x, y) => city.hasButton(x / PERIOD, y / PERIOD),

    /** 'idle', 'wait', or 'walk' for a push-button intersection. */
    buttonState(x, y) {
      const button = buttons.get(`${x},${y}`)
      if (!holdAt(button)) return waitingAt(button) ? 'wait' : 'idle'
      const { walk, walkLeft } = signalAt(x, y)
      if (walk) return 'walk'
      return walkLeft > 0 ? 'wait' : 'idle'
    },

    /** Someone else in the race pressed it `at` a moment on the shared clock. */
    pressButton(x, y, at = null) {
      const key = `${x},${y}`
      const button = buttons.get(key) ?? { x, y, presses: [], holds: [] }
      if (at === null && (holdAt(button) || waitingAt(button))) return false
      buttons.set(key, button)
      button.presses.push(at ?? clock)
      planHolds(button)
      return true
    },

    /** Is there a gap for a car to pull out of a driveway at x? */
    canJoin(row, x, car) {
      const lane = laneFor('h', row)
      const from = joinPoint(lane, x)
      const clear = lane.cars.every((other) => {
        const gap = Math.abs(other.u - from) - (other.w + car.w) / 2
        return gap > (other.u > from ? 1.3 : 3.2)
      })
      return clear && roomAfter(lane, nextEdge(lane.dir, from) - PERIOD) > car.w + 0.6
    },

    /** Hand over a car that is about to turn right out of a driveway. */
    join(row, x, car) {
      const lane = laneFor('h', row)
      const from = joinPoint(lane, x)
      car.arc = { x: car.x, y: car.y, heading: car.heading, from, side: 'right' }
      car.u = from
      car.turned = true
      car.turnAt = null
      car.lot = false
      insert(lane, car)
    },

    /** Take over a car that is passing progress `u` along a lane, if any. */
    takeAt(row, u, reach) {
      const lane = lanes.get(`h${row}`)
      const car = lane?.cars.find((other) => other.kind === 'car' && !other.arc && other.u >= u && other.u < u + reach)
      if (!car) return null
      lane.cars.splice(lane.cars.indexOf(car), 1)
      car.turnAt = null
      lane.exits.push(car)
      return car
    },

    configure(next) {
      settings = { ...settings, ...next }
    },

    update(dt, x, y) {
      clock += dt
      announceWalks(dt)
      syncLanes(x, y)
      countBoxes()
      const turning = []
      lanes.forEach((lane) => {
        feed(lane, dt)
        lane.exits = lane.exits.filter((car) => !car.gone && car.y - lane.index < car.w / 2 + 0.45)
        const speeds = lane.cars.map((car, i) => speedOf(lane, car, lane.cars[i + 1]))
        lane.cars.forEach((car, i) => {
          car.v = speeds[i]
          car.u += car.v * dt
          if (car.turned && !car.arc) {
            car.turned = false
            planTurn(lane, car)
          }
          setPose(lane, car)
          if (car.turnAt != null && car.u >= car.turnAt + TURNS[car.side].across - TURNS[car.side].radius) turning.push([lane, car])
        })
      })
      turning.forEach(([lane, car]) => finishTurn(lane, car))
    },

    /** Move the lights on without the cars, after this tab was asleep. */
    skip(seconds) {
      clock += seconds
    },

    clear() {
      lanes.forEach((lane) => lane.cars.forEach(onRemove))
      lanes.clear()
    },
  }
}
