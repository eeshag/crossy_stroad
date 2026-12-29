/**
 * Traffic for the Game Modes page. Everything is in CSS pixels, with no DOM,
 * so it can run in a plain script. Two layouts:
 *   cross: one intersection with stoplights, centred on (width/2, height/2)
 *   rows:  separate two-way roads, one under the other, for phones
 */
export const TILE = 44
// The camera looks down at an angle, so anything running up the screen is shorter.
const TILT = 0.79
export const CURB = 52
const LANE = 26
const SIDEWALK = 57
const WALK = 77
export const STOP = 98
const BOX = WALK + 16
// Cars facing up or down need extra room, because their roofs hide what is behind.
const BUMPER = { x: 10, y: 28 }
// A car waiting at the line can be a hair past it from rounding.
const LINE = -STOP + 1
const ACCEL = 150
const BRAKE = 260

/** Lengths, in tiles, of the rows in the cars.webp sprite sheet. */
const VEHICLES = [1.4, 1.4, 1.4, 1.4, 1.4, 2, 2.3, 2.1]

const PHASES = [
  { green: 'y', time: 6.5 },
  { yellow: 'y', time: 1.3 },
  { time: 1.1 },
  { green: 'x', time: 6.5 },
  { yellow: 'x', time: 1.3 },
  { time: 1.1 },
]

const HOP = 22
const HOP_TIME = 0.23
const REST = 0.07
const CROSSING = Math.ceil((WALK * 2) / HOP) * (HOP_TIME + REST) + 0.4
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]]

export function createJunction(layout, random = Math.random) {
  const between = (min, max) => min + random() * (max - min)
  const cross = layout.kind === 'cross'
  let { width, height } = layout
  let roads = layout.roads ?? []
  let phase = Math.floor(random() * 2) * 3
  let clock = 0

  const lanes = []
  const addLane = (lane) => lanes.push({ cars: [], next: between(0.5, 4), ...lane })
  if (cross) {
    addLane({ axis: 'x', sign: 1, off: LANE })
    addLane({ axis: 'x', sign: -1, off: -LANE })
    addLane({ axis: 'y', sign: -1, off: LANE })
    addLane({ axis: 'y', sign: 1, off: -LANE })
  } else {
    roads.forEach((_, road) => {
      addLane({ axis: 'x', sign: 1, off: 18, road })
      addLane({ axis: 'x', sign: -1, off: -18, road })
    })
  }

  const half = (lane) => (lane.axis === 'x' ? width : height) / 2

  function newCar(lane, at) {
    const sprite = Math.floor(random() * VEHICLES.length)
    const length = VEHICLES[sprite] * TILE * (lane.axis === 'y' ? TILT : 1)
    const top = between(105, 125)
    // `at` is how far the middle of the car is past the middle of the road.
    return { sprite, length, top, speed: top, at: at ?? -half(lane) - length / 2 - 20 }
  }

  // Start with some traffic already on the way.
  lanes.forEach((lane) => {
    const from = cross ? -half(lane) + 60 : -half(lane)
    const to = cross ? -STOP - 90 : half(lane)
    if (to > from && random() < 0.8) lane.cars.push(newCar(lane, between(from, to)))
  })

  const walker = { x: 0, y: 0, lift: 0, facing: 2, corner: 3, crossing: null, path: [], pause: 1, hop: null }

  const inBox = (axis) =>
    lanes.some((lane) => lane.axis === axis && lane.cars.some(({ at, length }) => at + length / 2 > LINE && at - length / 2 < BOX))

  /** May a car that has not reached the stop line yet drive through? */
  function mayEnter(lane, car) {
    const { green, yellow } = PHASES[phase]
    if (walker.crossing === lane.axis || inBox(lane.axis === 'x' ? 'y' : 'x')) return false
    if (green === lane.axis) return true
    const toLine = -STOP - (car.at + car.length / 2)
    return yellow === lane.axis && toLine < (car.speed * car.speed) / (2 * BRAKE)
  }

  function drive(lane, dt) {
    lane.cars.forEach((car, i) => {
      const front = car.at + car.length / 2
      let room = Infinity
      if (i > 0) room = lane.cars[i - 1].at - lane.cars[i - 1].length / 2 - BUMPER[lane.axis] - front
      if (cross && front <= LINE && !mayEnter(lane, car)) room = Math.min(room, -STOP - front)
      const safe = Math.sqrt(2 * BRAKE * Math.max(0, room))
      car.speed = Math.min(car.top, car.speed + ACCEL * dt, safe)
      car.at += Math.min(car.speed * dt, Math.max(0, room))
    })
    if (lane.cars.length && lane.cars[0].at - lane.cars[0].length / 2 > half(lane) + 20) lane.cars.shift()
    lane.next -= dt
    if (lane.next > 0) return
    const car = newCar(lane)
    const last = lane.cars.at(-1)
    if (last && last.at - last.length / 2 < car.at + car.length / 2 + 30) return
    lane.cars.push(car)
    lane.next = cross ? between(2.5, 6) : between(3, 8)
  }

  /** Decide where to go next, once the last trip is over. */
  function plan() {
    if (!cross) {
      const seen = roads.filter(({ y }) => y > layout.view[0] && y < layout.view[1])
      const choices = seen.length ? seen : roads
      const { curb } = choices[Math.floor(random() * choices.length)]
      const right = random() < 0.5
      Object.assign(walker, { x: right ? -40 : width + 40, y: curb })
      walker.path = [[right ? width + 40 : -40, curb]]
      return
    }
    walker.crossing = null
    const [sx, sy] = CORNERS[walker.corner]
    if (walker.next == null) {
      if (random() < 0.3) {
        // A stroll along the sidewalk, which does not go anywhere, and back.
        const flat = random() < 0.5
        const reach = (flat ? width : height) / 2
        const far = Math.max(WALK, reach * between(0.45, 0.8))
        const near = flat ? [sx * WALK, sy * SIDEWALK] : [sx * SIDEWALK, sy * WALK]
        const end = flat ? [sx * far, sy * SIDEWALK] : [sx * SIDEWALK, sy * far]
        walker.path = [near, end, near, [sx * WALK, sy * WALK]]
        return
      }
      walker.next = (walker.corner + (random() < 0.5 ? 1 : 3)) % 4
      const [nx, ny] = CORNERS[walker.next]
      walker.facing = nx !== sx ? (nx > sx ? 1 : 3) : ny > sy ? 2 : 0
    }
    // Wait for the light, with enough of it left to get all the way across.
    const [nx, ny] = CORNERS[walker.next]
    const road = nx !== sx ? 'y' : 'x'
    const { green, time } = PHASES[phase]
    if (!green || green === road || time - clock < CROSSING || inBox(road)) return
    walker.crossing = road
    walker.corner = walker.next
    walker.next = null
    walker.path = [[nx * WALK, ny * WALK]]
  }

  function walk(dt) {
    if (walker.hop) {
      const { hop } = walker
      hop.t += dt
      const t = Math.min(1, hop.t / HOP_TIME)
      walker.x = hop.from[0] + (hop.to[0] - hop.from[0]) * t
      walker.y = hop.from[1] + (hop.to[1] - hop.from[1]) * t
      walker.lift = 9 * 4 * t * (1 - t)
      if (hop.t < HOP_TIME + REST) return
      walker.hop = null
      if (!walker.path.length) walker.pause = cross ? between(0.4, 1.2) : 1
    }
    walker.pause -= dt
    if (walker.pause > 0) return
    if (!walker.path.length) plan()
    if (!walker.path.length) return
    const [tx, ty] = walker.path[0]
    const [dx, dy] = [tx - walker.x, ty - walker.y]
    const distance = Math.hypot(dx, dy)
    if (distance > 1) walker.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0
    const part = Math.min(1, HOP / Math.max(1, distance))
    walker.hop = { t: 0, from: [walker.x, walker.y], to: [walker.x + dx * part, walker.y + dy * part] }
    if (part === 1) walker.path.shift()
  }

  if (cross) Object.assign(walker, { x: -WALK, y: WALK })
  else Object.assign(walker, { x: width * 0.3, y: roads[0]?.curb ?? 0, pause: 0, path: [[width + 40, roads[0]?.curb ?? 0]] })

  return {
    walker,

    resize(next) {
      ;({ width, height } = next)
      roads = next.roads ?? []
      layout = next
    },

    step(dt) {
      clock += dt
      if (clock >= PHASES[phase].time) {
        clock = 0
        phase = (phase + 1) % PHASES.length
      }
      lanes.forEach((lane) => drive(lane, dt))
      walk(dt)
    },

    /** Colour of the light facing traffic on this axis. */
    light(axis) {
      const { green, yellow } = PHASES[phase]
      return green === axis ? 'green' : yellow === axis ? 'yellow' : 'red'
    },

    /** Every car, placed relative to the middle of its road. */
    cars() {
      return lanes.flatMap((lane) =>
        lane.cars.map(({ at, length, sprite }) => {
          const along = at * lane.sign
          const x = lane.axis === 'x' ? along : lane.off
          const y = lane.axis === 'y' ? along : lane.off
          const facing = lane.axis === 'x' ? (lane.sign > 0 ? 1 : 3) : lane.sign > 0 ? 2 : 0
          return { x, y, facing, sprite, length, axis: lane.axis, road: lane.road }
        }),
      )
    },
  }
}
