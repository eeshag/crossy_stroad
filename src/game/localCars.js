import { looseDice } from '../lib/dice.js'
import { BACKING, BACKING_DISTANCE, BACKING_TIME, backingOffset, loopLength, loopPose } from './grid/lots.js'
import { CAR_COLORS, COMPACT, vehicleWidth } from './models.js'

// Seconds a driver takes to turn around at the end of a street.
const TURNAROUND = 0.9

const headingOf = (from, to) => Math.atan2(to.y - from.y, to.x - from.x)

/** Position and heading at a distance along a path of neighbouring tiles. */
function pathPose(path, distance) {
  const i = Math.min(path.length - 1, Math.max(0, Math.round(distance)))
  const t = distance - i
  const here = path[i]
  const before = path[i - 1]
  const after = path[i + 1]
  const enter = before ? headingOf(before, here) : headingOf(here, after)
  const leave = after ? headingOf(here, after) : enter
  const bend = Math.atan2(Math.sin(leave - enter), Math.cos(leave - enter))
  if (Math.abs(bend) < 0.1) return { x: here.x + Math.cos(enter) * t, y: here.y + Math.sin(enter) * t, heading: enter }
  // Round the corner, from the middle of one side of the tile to the next.
  const turn = (t + 0.5) * (Math.PI / 2)
  const back = 0.5 - Math.sin(turn) * 0.5
  const side = (1 - Math.cos(turn)) * 0.5
  return {
    x: here.x - Math.cos(enter) * back + Math.cos(leave) * side,
    y: here.y - Math.sin(enter) * back + Math.sin(leave) * side,
    heading: enter + bend * (t + 0.5),
  }
}

/**
 * Cars that do not drive in a straight line across the map. Everything uses
 * x to the east and y to the north.
 *   loops:   [{ left, right, low, high, spin, cars }], circling for a space
 *   drivers: [{ path }], going up and down one street all day
 *   backers: [{ x, y, back }], leaving a space in the direction `back`
 */
export function createLocalCars({ dice = looseDice, loops = [], drivers = [], backers = [], speed, wait = [0.5, 6], onAdd, onRemove, onWarn }) {
  const { pick, rand } = dice

  function newCar(kind, extra) {
    const car = { kind, size: 0, w: vehicleWidth(kind), dir: 1, color: pick(CAR_COLORS), v: 0, x: 0, y: 0, heading: 0, ...extra }
    onAdd(car)
    return car
  }

  const circuits = loops.map((loop) => {
    const length = loopLength(loop)
    const pace = speed * rand(0.9, 1.15)
    const shift = rand(0, length)
    // Uneven spacing, but never close enough to touch.
    const cars = Array.from({ length: loop.cars }, (_, i) =>
      newCar(pick(['car', 'car', 'pickup']), { at: (shift + ((i + rand(0, 0.35)) * length) / loop.cars) % length }),
    )
    const poseAt = (car, t) => loopPose(loop, loop.spin, (((car.at + loop.spin * pace * t) % length) + length) % length)
    return { loop, length, pace, cars, poseAt }
  })

  const commuters = drivers.map(({ path }) => {
    const car = newCar(pick(['car', 'car', 'pickup']), { path, at: rand(0, path.length - 1), way: pick([1, -1]), turning: 0 })
    return car
  })

  const parked = backers.map(({ x, y, back }) =>
    newCar('car', { x, y, home: { x, y }, back, w: COMPACT, compact: true, heading: Math.atan2(-back.y, -back.x), wait: rand(...wait), time: null }),
  )

  function updateCommuter(car, dt) {
    const end = car.path.length - 1
    if (car.turning > 0) {
      car.v = 0
      car.turning = Math.max(0, car.turning - dt)
      car.heading += (Math.PI / TURNAROUND) * dt
      return
    }
    car.v = speed
    car.at += car.way * speed * dt
    if (car.at <= 0 || car.at >= end) {
      car.at = car.at <= 0 ? 0 : end
      Object.assign(car, pathPose(car.path, car.at))
      if (car.way < 0) car.heading += Math.PI
      car.way *= -1
      car.turning = TURNAROUND
      return
    }
    Object.assign(car, pathPose(car.path, car.at))
    if (car.way < 0) car.heading += Math.PI
  }

  /** Drivers check for other cars before backing out. Only cars. */
  function clearOfCars(x, y) {
    if (parked.some((car) => car.time !== null && Math.hypot(car.home.x + car.back.x - x, car.home.y + car.back.y - y) < 1.45)) return false
    for (let t = 0; t <= BACKING_TIME + 0.2; t += 0.12) {
      const near = (pose) => Math.hypot(pose.x - x, pose.y - y) < 1.45
      if (circuits.some(({ cars, poseAt }) => cars.some((car) => near(poseAt(car, t))))) return false
      const busy = commuters.some((car) => {
        const end = car.path.length - 1
        const at = car.at + car.way * speed * t
        // It may be turning around at the end by then, or already on its way back.
        const back = at < 0 ? -at : at > end ? 2 * end - at : at
        return [Math.min(end, Math.max(0, at)), Math.min(end, Math.max(0, back))].some((place) => near(pathPose(car.path, place)))
      })
      if (busy) return false
    }
    return true
  }

  function updateBacker(car, dt) {
    if (car.time === null) {
      car.v = 0
      car.wait -= dt
      if (car.wait > 0) return
      if (!clearOfCars(car.home.x + car.back.x * BACKING_DISTANCE, car.home.y + car.back.y * BACKING_DISTANCE)) {
        car.wait = 0.25
        return
      }
      car.time = 0
      onWarn?.(car.home.x - car.back.x * -0.4, car.home.y + car.back.y * 0.4)
    }
    const before = backingOffset(car.time)
    car.time += dt
    const out = backingOffset(car.time)
    const shiver = car.time < BACKING.warn ? Math.sin(car.time * 70) * 0.035 : 0
    car.v = (Math.abs(out - before) * BACKING_DISTANCE) / dt
    car.x = car.home.x + car.back.x * out * BACKING_DISTANCE + car.back.y * shiver
    car.y = car.home.y + car.back.y * out * BACKING_DISTANCE + car.back.x * shiver
    if (car.time < BACKING_TIME) return
    Object.assign(car, { time: null, wait: rand(...wait), ...car.home })
  }

  const all = [...circuits.flatMap(({ cars }) => cars), ...commuters, ...parked]

  return {
    cars: all,
    update(dt) {
      if (!dt) return
      circuits.forEach(({ loop, length, pace, cars, poseAt }) => {
        cars.forEach((car) => {
          car.v = pace
          car.at = (((car.at + loop.spin * pace * dt) % length) + length) % length
          Object.assign(car, poseAt(car, 0))
        })
      })
      commuters.forEach((car) => updateCommuter(car, dt))
      parked.forEach((car) => updateBacker(car, dt))
    },
    clear() {
      all.forEach(onRemove)
    },
  }
}
