import { looseDice } from '../lib/dice.js'
import { CAR_COLORS, SIDE, vehicleWidth } from './models.js'

const LONGEST = 3
const BUMPER_GAP = 0.45
const TURN_RADIUS = 0.6

/** Vehicles nose to tail around a loop, each remembering its usual headway. */
function fillLoop({ minimum, gap, kinds, dir, pickupSize = 0, dice }) {
  const { pick, rand } = dice
  const vehicles = []
  let cursor = 0
  while (cursor < minimum) {
    const kind = pick(kinds)
    const size = kind === 'pickup' ? pickupSize : 0
    const w = vehicleWidth(kind, size)
    const headway = rand(gap[0], gap[1])
    vehicles.push({ at: cursor + w / 2, w, kind, size, dir, color: pick(CAR_COLORS), space: headway })
    cursor += w + headway
  }
  if (dir < 0) {
    // Driving the other way, the car ahead is the previous one in the list.
    const spaces = vehicles.map((vehicle) => vehicle.space)
    vehicles.forEach((vehicle, i) => {
      vehicle.space = spaces[(i + spaces.length - 1) % spaces.length]
    })
  }
  return { vehicles, loop: cursor }
}

/**
 * One lane of traffic. Vehicles keep their distance from the one ahead, and
 * the lane loops well outside the visible area. Vehicle x is its centre, in
 * tiles. Set lane.stopAt to hold traffic at a stop line, or null to release it.
 */
export function createLane({ cols, speed, dir, gap, kinds, pickupSize, dice = looseDice }) {
  const start = -SIDE - LONGEST
  const { vehicles, loop } = fillLoop({ minimum: cols + (SIDE + LONGEST) * 2, gap, kinds, dir, pickupSize, dice })
  const shift = dice.rand(0, loop)
  vehicles.forEach((vehicle) => {
    vehicle.x = start + ((vehicle.at + shift) % loop)
  })
  return { vehicles, speed, dir, start, loop, stopAt: null }
}

function laneSpeed(lane, vehicle, index) {
  const { vehicles, dir, loop, speed, stopAt } = lane
  // Someone who has stopped to talk.
  if (vehicle.held) return 0
  const count = vehicles.length
  const ahead = vehicles[(index + dir + count) % count]
  const distance = (((ahead.x - vehicle.x) * dir) % loop + loop) % loop || loop
  const space = distance - (vehicle.w + ahead.w) / 2
  // After a red light, cars bunch up; let them drift back to normal spacing.
  let v = space < vehicle.space ? speed * (0.55 + (0.45 * Math.max(0, space)) / vehicle.space) : speed
  v = Math.min(v, Math.max(0, space - BUMPER_GAP) * 6)
  // Someone who has stepped aside can walk past whatever they stopped for.
  if (stopAt != null && !vehicle.clear) {
    const toLine = (stopAt - vehicle.x) * dir - vehicle.w / 2
    // Cars already over the line carry on and clear the crossing.
    if (toLine > -0.1) v = Math.min(v, Math.max(0, toLine) * 5)
  }
  return v
}

export function updateLane(lane, dt) {
  const speeds = lane.vehicles.map((vehicle, i) => laneSpeed(lane, vehicle, i))
  lane.vehicles.forEach((vehicle, i) => {
    vehicle.x += lane.dir * speeds[i] * dt
    if (vehicle.x >= lane.start + lane.loop) vehicle.x -= lane.loop
    else if (vehicle.x < lane.start) vehicle.x += lane.loop
  })
}

/** Move a lane nobody was watching to where it would be by now. */
export function skipLane(lane, seconds) {
  const { dir, speed, start, loop } = lane
  lane.vehicles.forEach((vehicle) => {
    vehicle.x = start + ((((vehicle.x - start + dir * speed * seconds) % loop) + loop) % loop)
  })
}

/** The vehicle touching x, if any. */
export function laneHits(lane, x) {
  return lane.vehicles.find((vehicle) => Math.abs(vehicle.x - x) < vehicle.w / 2 + 0.16)
}

/**
 * Cars that turn right off one road, drive up a side street, and turn right
 * onto the next road. They share one looping path, so they never collide.
 */
export function createTurningFlow({ cols, fromRow, toRow, col, speed, gap, kinds, pickupSize, dice = looseDice }) {
  const edge = cols + SIDE + LONGEST
  const straight = edge - col - TURN_RADIUS
  const arc = (Math.PI / 2) * TURN_RADIUS
  const street = toRow - fromRow - TURN_RADIUS * 2
  const length = straight * 2 + arc * 2 + street
  const { vehicles, loop } = fillLoop({ minimum: length, gap, kinds, dir: 1, pickupSize, dice })
  const shift = dice.rand(0, loop)
  const flow = { vehicles, speed, loop, fromRow, toRow, col, straight, arc, street, edge }
  vehicles.forEach((vehicle) => {
    vehicle.s = (vehicle.at + shift) % loop
    Object.assign(vehicle, flowPose(flow, vehicle.s))
  })
  return flow
}

/** Position (x, row) and heading in radians, at a distance along the path. */
export function flowPose(flow, s) {
  const { straight, arc, street, edge, col, fromRow, toRow } = flow
  const r = TURN_RADIUS
  if (s < straight) return { x: edge - s, y: fromRow, heading: Math.PI }
  let d = s - straight
  if (d < arc) {
    const a = d / r
    return { x: col + r - r * Math.sin(a), y: fromRow + r - r * Math.cos(a), heading: Math.PI - a }
  }
  d -= arc
  if (d < street) return { x: col, y: fromRow + r + d, heading: Math.PI / 2 }
  d -= street
  if (d < arc) {
    const a = d / r
    return { x: col + r - r * Math.cos(a), y: toRow - r + r * Math.sin(a), heading: Math.PI / 2 - a }
  }
  return { x: col + r + d - arc, y: toRow, heading: 0 }
}

export function updateFlow(flow, dt) {
  flow.vehicles.forEach((vehicle) => {
    vehicle.s = (vehicle.s + flow.speed * dt) % flow.loop
    Object.assign(vehicle, flowPose(flow, vehicle.s))
  })
}

export function flowHits(flow, x, y) {
  return flow.vehicles.find((vehicle) => {
    const dx = x - vehicle.x
    const dy = y - vehicle.y
    const along = dx * Math.cos(vehicle.heading) + dy * Math.sin(vehicle.heading)
    const across = dy * Math.cos(vehicle.heading) - dx * Math.sin(vehicle.heading)
    return Math.abs(along) < vehicle.w / 2 + 0.16 && Math.abs(across) < 0.5
  })
}

/** Two-way roads: the half nearest the camera drives right, the far half left. */
export function laneDirection(indexFromNear, lanes) {
  return indexFromNear < Math.ceil(lanes / 2) ? 1 : -1
}

export function laneLines(indexFromNear, lanes) {
  const median = lanes > 1 && indexFromNear === Math.ceil(lanes / 2)
  return {
    near: indexFromNear === 0 ? 'edge' : median ? 'median' : 'dash',
    far: indexFromNear === lanes - 1 ? 'edge' : undefined,
  }
}
