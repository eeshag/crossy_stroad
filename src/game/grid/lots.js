import { looseDice } from '../../lib/dice.js'
import { CAR_COLORS, COMPACT, vehicleWidth } from '../models.js'
import { DRIVEWAYS, isLot, PERIOD, ROAD } from './city.js'

const RADIUS = 0.6
const ARC = (Math.PI / 2) * RADIUS
// The nearest lane of the street, in rows of the block's interior.
const STREET = -2
const DRIVEWAY_SPEED = 2.8
const MAX_CARS = 5
// Backing out: a twitch of warning, then reverse, hesitate, and pull back in.
export const BACKING = { warn: 0.45, out: 0.5, pause: 0.6, back: 0.8 }
export const BACKING_TIME = BACKING.warn + BACKING.out + BACKING.pause + BACKING.back
export const BACKING_DISTANCE = 1.05
// Loops that cars circle in every lot, as corners of the block's interior.
const LOOPS = [
  { left: 1, right: 8, low: 1, high: 7, spin: 1, cars: [3, 4] },
  { left: 3, right: 6, low: 3, high: 5, spin: -1, cars: [1, 2] },
]

/** Position and heading at a distance around a rounded rectangle. */
export function loopPose({ left, right, low, high }, spin, distance) {
  const across = right - left - RADIUS * 2
  const up = high - low - RADIUS * 2
  let d = distance
  // Counterclockwise from the lower left: each side, then its corner.
  const sides = [
    [left + RADIUS, low, across, 0],
    [right, low + RADIUS, up, Math.PI / 2],
    [right - RADIUS, high, across, Math.PI],
    [left, high - RADIUS, up, -Math.PI / 2],
  ]
  for (const [x, y, length, heading] of sides) {
    const cos = Math.cos(heading)
    const sin = Math.sin(heading)
    if (d < length) return { x: x + cos * d, y: y + sin * d, heading: spin > 0 ? heading : heading + Math.PI }
    d -= length
    if (d < ARC) {
      const a = d / RADIUS
      const ahead = length + Math.sin(a) * RADIUS
      const inward = (1 - Math.cos(a)) * RADIUS
      const turned = heading + a
      return {
        x: x + cos * ahead - sin * inward,
        y: y + sin * ahead + cos * inward,
        heading: spin > 0 ? turned : turned + Math.PI,
      }
    }
    d -= ARC
  }
  return { x: left + RADIUS, y: low, heading: spin > 0 ? 0 : Math.PI }
}

export const loopLength = ({ left, right, low, high }) => 2 * (right - left + high - low) - RADIUS * 8 + Math.PI * 2 * RADIUS

const OUTER = LOOPS[0]
const OUTER_LENGTH = loopLength(OUTER)
// Distances around the outer loop where the driveways meet it.
const EXIT_AT = OUTER_LENGTH - ARC
const ENTRY_AT = OUTER.right - OUTER.left - RADIUS * 2 + ARC

/** How far out of its space a backing car is, from 0 to 1. */
export function backingOffset(time) {
  let t = time - BACKING.warn
  if (t < 0) return 0
  if (t < BACKING.out) return t / BACKING.out
  t -= BACKING.out + BACKING.pause
  return t < 0 ? 1 : Math.max(0, 1 - t / BACKING.back)
}

/**
 * Cars in parking lots: circling for a closer space, crossing the sidewalk to
 * come and go, and backing out after checking for cars but not for people.
 */
export function createLotTraffic({ city, dice = () => looseDice, traffic, onAdd, onRemove, onWarn }) {
  const lots = new Map()

  function newCar(roll, kind, extra) {
    const car = { kind, size: 0, w: vehicleWidth(kind), dir: 1, color: roll.pick(CAR_COLORS), v: 0, lot: true, ...extra }
    onAdd(car)
    return car
  }

  function open(bx, by) {
    const roll = dice(`lot ${bx},${by}`)
    const { pick, rand } = roll
    const origin = { x: bx * PERIOD + ROAD + 1, y: by * PERIOD + ROAD + 1 }
    const loops = LOOPS.map((loop) => {
      const length = loopLength(loop)
      const count = Math.round(rand(loop.cars[0], loop.cars[1]))
      const shift = rand(0, length)
      // Uneven spacing, but never close enough to touch.
      const cars = Array.from({ length: count }, (_, i) =>
        newCar(roll, pick(['car', 'car', 'pickup']), { at: (shift + ((i + rand(0, 0.35)) * length) / count) % length }),
      )
      return { loop, length, cars, pace: rand(0.85, 1.15) }
    })
    const backers = []
    for (let ix = 0; ix < 10; ix += 1) {
      for (let iy = 0; iy < 8; iy += 1) {
        if (!city.cellAt(origin.x + ix, origin.y + iy).backer) continue
        const home = { x: origin.x + ix, y: origin.y + iy }
        backers.push(newCar(roll, 'car', { ...home, home, w: COMPACT, compact: true, heading: -Math.PI / 2, wait: rand(0.5, 6), time: null }))
      }
    }
    return { dice: roll, origin, loops, backers, leaving: null, arriving: null, cooldown: rand(0, 3) }
  }

  function carsOf(lot) {
    return [...lot.loops.flatMap(({ cars }) => cars), ...lot.backers, lot.leaving, lot.arriving].filter(Boolean)
  }

  function close(key) {
    carsOf(lots.get(key)).forEach((car) => {
      car.gone = true
      onRemove(car)
    })
    lots.delete(key)
  }

  function updateLoops(lot, dt, speed) {
    lot.loops.forEach(({ loop, length, cars, pace }) => {
      ;[...cars].forEach((car) => {
        car.v = speed * pace
        const before = car.at
        car.at = (car.at + loop.spin * car.v * dt + length) % length
        const wantsOut = loop === OUTER && before < EXIT_AT && car.at >= EXIT_AT && car.kind === 'car'
        if (wantsOut && !lot.leaving && cars.length > 2 && lot.dice.random() < 0.6) {
          cars.splice(cars.indexOf(car), 1)
          car.y = lot.origin.y + OUTER.low + RADIUS
          lot.leaving = car
          return
        }
        const pose = loopPose(loop, loop.spin, car.at)
        car.x = lot.origin.x + pose.x
        car.y = lot.origin.y + pose.y
        car.heading = pose.heading
      })
    })
  }

  /** Out over the sidewalk, stopping on it if the street is busy. */
  function updateLeaving(lot, dt) {
    const car = lot.leaving
    if (!car) return
    const row = lot.origin.y + STREET
    const x = lot.origin.x + DRIVEWAYS.exit
    const hold = row + RADIUS + car.w / 2
    car.heading = -Math.PI / 2
    car.x = x
    if (!car.committed && car.y - hold < 0.3) car.committed = traffic.canJoin(row, x, car)
    car.v = car.committed ? DRIVEWAY_SPEED : Math.min(DRIVEWAY_SPEED, Math.max(0, car.y - hold) * 6)
    car.y -= car.v * dt
    if (car.y > row + RADIUS) return
    car.y = row + RADIUS
    car.committed = false
    lot.leaving = null
    traffic.join(row, x, car)
  }

  /** In from the street, across the sidewalk, and into the loop. */
  function updateArriving(lot, dt, speed) {
    const row = lot.origin.y + STREET
    const x = lot.origin.x + DRIVEWAYS.entry
    const { cars, pace } = lot.loops[0]
    lot.cooldown -= dt
    if (!lot.arriving) {
      if (lot.cooldown > 0 || cars.length >= MAX_CARS) return
      const car = traffic.takeAt(row, -(x + RADIUS), 0.25)
      if (!car) return
      Object.assign(car, { lot: true, path: 0, committed: false })
      lot.arriving = car
      lot.cooldown = lot.dice.rand(1.5, 6)
    }
    const car = lot.arriving
    const total = ARC + OUTER.low - STREET
    const hold = ARC + 1.7 - car.w / 2
    if (!car.committed && car.path > hold - 0.4) {
      const travel = total - car.path
      car.committed = cars.every((other) => {
        const behind = (ENTRY_AT - other.at + OUTER_LENGTH) % OUTER_LENGTH
        return behind > travel + 2.3
      })
    }
    const pull = speed * pace
    car.v = car.committed ? pull : Math.min(DRIVEWAY_SPEED, Math.max(0, hold - car.path) * 6)
    car.path += car.v * dt
    if (car.path < ARC) {
      const a = car.path / RADIUS
      car.x = x + RADIUS - Math.sin(a) * RADIUS
      car.y = row + (1 - Math.cos(a)) * RADIUS
      car.heading = Math.PI - a
      return
    }
    car.x = x
    car.y = row + RADIUS + car.path - ARC
    car.heading = Math.PI / 2
    if (car.path < total) return
    lot.arriving = null
    car.at = ENTRY_AT
    car.committed = false
    cars.push(car)
  }

  /** Would any circling car reach this spot before the driver is done? */
  function aisleClear(lot, x, y, speed) {
    return lot.loops.every(({ loop, length, cars, pace }) =>
      cars.every((car) => {
        for (let t = 0; t <= BACKING_TIME + 0.2; t += 0.12) {
          const pose = loopPose(loop, loop.spin, (car.at + loop.spin * speed * pace * t + length) % length)
          if (Math.hypot(lot.origin.x + pose.x - x, lot.origin.y + pose.y - y) < 1.45) return false
        }
        return true
      }),
    )
  }

  function updateBackers(lot, dt, speed) {
    lot.backers.forEach((car) => {
      if (car.time === null) {
        car.v = 0
        car.wait -= dt
        if (car.wait > 0) return
        if (!aisleClear(lot, car.home.x, car.home.y + BACKING_DISTANCE, speed)) {
          car.wait = 0.25
          return
        }
        car.time = 0
        onWarn?.(car.home.x, car.home.y)
      }
      car.time += dt
      const y = car.home.y + backingOffset(car.time) * BACKING_DISTANCE
      car.v = Math.abs(y - car.y) / dt
      car.y = y
      car.x = car.home.x + (car.time < BACKING.warn ? Math.sin(car.time * 70) * 0.035 : 0)
      if (car.time < BACKING_TIME) return
      Object.assign(car, { time: null, wait: lot.dice.rand(2.5, 8), ...car.home })
    })
  }

  return {
    /** blocks is the set of "bx,by" keys currently on screen. */
    update(dt, speed, blocks) {
      lots.forEach((_, key) => {
        if (!blocks.has(key)) close(key)
      })
      blocks.forEach((key) => {
        if (lots.has(key)) return
        const [bx, by] = key.split(',').map(Number)
        if (isLot(city.typeAt(bx, by))) lots.set(key, open(bx, by))
      })
      if (!dt) return
      lots.forEach((lot) => {
        updateLoops(lot, dt, speed)
        updateLeaving(lot, dt)
        updateArriving(lot, dt, speed)
        updateBackers(lot, dt, speed)
      })
    },
    forEachCar(visit) {
      lots.forEach((lot) => carsOf(lot).forEach(visit))
    },
    clear() {
      ;[...lots.keys()].forEach(close)
    },
  }
}
