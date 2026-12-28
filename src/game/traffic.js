import { CAR_COLORS, SIDE, vehicleWidth } from './models.js'

const LONGEST = 3

export function rand(min, max) {
  return min + Math.random() * (max - min)
}

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

/**
 * One lane of traffic. Every vehicle in a lane shares a speed, so they never
 * drive through each other, and the lane loops well outside the visible area.
 * Vehicle x is the centre of the vehicle, in tiles.
 */
export function createLane({ cols, speed, dir, gap, kinds }) {
  const start = -SIDE - LONGEST
  const minimum = cols + (SIDE + LONGEST) * 2
  const vehicles = []
  let cursor = 0
  while (cursor < minimum) {
    const kind = pick(kinds)
    const w = vehicleWidth(kind)
    vehicles.push({ x: cursor + w / 2, w, kind, dir, color: pick(CAR_COLORS) })
    cursor += w + rand(gap[0], gap[1])
  }
  const loop = cursor
  const shift = rand(0, loop)
  vehicles.forEach((vehicle) => {
    vehicle.x = start + ((vehicle.x + shift) % loop)
  })
  return { vehicles, speed, dir, start, loop }
}

export function updateLane(lane, dt) {
  lane.vehicles.forEach((vehicle) => {
    vehicle.x += lane.dir * lane.speed * dt
    if (vehicle.x >= lane.start + lane.loop) vehicle.x -= lane.loop
    else if (vehicle.x < lane.start) vehicle.x += lane.loop
  })
}

export function laneHits(lane, x) {
  return lane.vehicles.some((vehicle) => Math.abs(vehicle.x - x) < vehicle.w / 2 + 0.16)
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
