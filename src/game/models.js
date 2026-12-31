import { Color, Mesh } from 'three'
import { PALETTE as P } from './palette.js'
import { buildGeometry, lettering, place, voxelMaterial } from './voxel.js'

/** How far the world continues past the playable columns, in tiles. */
export const SIDE = 15
export const CAR_COLORS = ['#E85D5D', '#F5CB55', '#4A90D9', '#F4F1E9', '#9333EA', '#5FB57A']
const VEHICLE_WIDTH = { car: 1.4, truck: 2.1, bus: 2.7, bike: 0.8, tram: 3.4, person: 0.4 }

export function hash(n) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}

/** Pickups come in sizes 0 to 3, because they keep getting bigger. */
export function vehicleWidth(kind, size = 0) {
  return kind === 'pickup' ? 1.7 + size * 0.3 : VEHICLE_WIDTH[kind]
}

/** Length of a parked car, which is squashed to fit its space. */
export const COMPACT = 0.87

function wheels(part, w) {
  const x = w / 2 - 0.3
  part.push([-x, 0, 0, 0.26, 0.22, 0.72, '#20242E'], [x, 0, 0, 0.26, 0.22, 0.72, '#20242E'])
}

// Vehicles are modelled driving toward +x.
function carPart(color) {
  const part = []
  wheels(part, 1.4)
  part.push(
    [0, 0.12, 0, 1.4, 0.28, 0.66, color],
    [-0.08, 0.4, 0, 0.78, 0.24, 0.56, P.glass],
    [-0.08, 0.62, 0, 0.72, 0.05, 0.58, color],
    [-0.08, 0.4, 0, 0.07, 0.24, 0.58, color],
    [0.7, 0.22, 0.2, 0.03, 0.1, 0.14, '#FFF6C9'],
    [0.7, 0.22, -0.2, 0.03, 0.1, 0.14, '#FFF6C9'],
    [-0.7, 0.24, 0.2, 0.03, 0.08, 0.14, '#B3262E'],
    [-0.7, 0.24, -0.2, 0.03, 0.08, 0.14, '#B3262E'],
  )
  return part
}

function truckPart(color) {
  const part = []
  wheels(part, 2.1)
  part.push(
    [0, 0.12, 0, 2.1, 0.16, 0.64, '#3A3F4C'],
    [-0.32, 0.28, 0, 1.4, 0.72, 0.72, P.offwhite],
    [-0.32, 0.52, 0, 1.42, 0.12, 0.74, color],
    [0.74, 0.28, 0, 0.58, 0.46, 0.66, color],
    [0.84, 0.48, 0, 0.4, 0.2, 0.68, P.glass],
    [1.05, 0.26, 0.2, 0.03, 0.1, 0.14, '#FFF6C9'],
    [1.05, 0.26, -0.2, 0.03, 0.1, 0.14, '#FFF6C9'],
  )
  return part
}

function busPart(color) {
  const part = []
  wheels(part, 2.7)
  part.push([0, 0.12, 0, 2.7, 0.78, 0.74, color], [0, 0.34, 0, 2.72, 0.08, 0.76, P.offwhite])
  for (let i = 0; i < 5; i += 1) part.push([-1.02 + i * 0.46, 0.5, 0, 0.34, 0.24, 0.77, P.glass])
  part.push([1.34, 0.46, 0, 0.04, 0.32, 0.6, P.glass], [0, 0.9, 0, 2.2, 0.06, 0.5, P.offwhite])
  return part
}

function pickupPart(color, size) {
  const w = vehicleWidth('pickup', size)
  const lift = 0.16 + size * 0.1
  const body = 0.34 + size * 0.17
  const cab = 0.26 + size * 0.07
  const front = w / 2
  const top = lift + body
  const part = []
  ;[-1, 1].forEach((end) => part.push([end * (front - 0.36), 0, 0, 0.36 + size * 0.05, lift + 0.16, 0.78, '#20242E']))
  part.push(
    [0, lift, 0, w, body, 0.72, color],
    [0.02, top, 0, w * 0.34, cab, 0.66, P.glass],
    [0.02, top + cab, 0, w * 0.32, 0.06, 0.68, color],
    // Bed walls and a very dark, very empty bed.
    [-w * 0.33, top, 0, w * 0.28, 0.02, 0.56, '#2A2E38'],
    [-w * 0.33, top, 0.32, w * 0.32, 0.1, 0.07, color],
    [-w * 0.33, top, -0.32, w * 0.32, 0.1, 0.07, color],
    // The grille grows with the truck.
    [front, lift + 0.06, 0, 0.05, body - 0.12, 0.46, '#C9CDD6'],
    [front, lift + body * 0.6, 0.29, 0.05, 0.1, 0.1, '#FFF6C9'],
    [front, lift + body * 0.6, -0.29, 0.05, 0.1, 0.1, '#FFF6C9'],
    [front + 0.02, lift - 0.04, 0, 0.1, 0.12, 0.74, '#9AA0AD'],
    [-front, lift + body * 0.5, 0.28, 0.04, 0.14, 0.1, '#B3262E'],
    [-front, lift + body * 0.5, -0.28, 0.04, 0.14, 0.1, '#B3262E'],
  )
  return part
}

function bikePart(color) {
  return [
    [-0.27, 0.04, 0, 0.26, 0.26, 0.06, '#20242E'],
    [0.27, 0.04, 0, 0.26, 0.26, 0.06, '#20242E'],
    [0, 0.26, 0, 0.5, 0.06, 0.06, '#F4F1E9'],
    [0.24, 0.3, 0, 0.06, 0.24, 0.34, '#4A5060'],
    [-0.1, 0.3, 0, 0.18, 0.18, 0.24, P.navy],
    [-0.06, 0.46, 0, 0.24, 0.3, 0.3, color],
    [-0.02, 0.76, 0, 0.24, 0.22, 0.24, '#C98F6B'],
    [-0.02, 0.94, 0, 0.3, 0.1, 0.28, P.offwhite],
  ]
}

function tramPart() {
  const part = [
    [0, 0.06, 0, 3.4, 0.16, 0.6, '#3A3F4C'],
    [0, 0.2, 0, 3.4, 0.72, 0.76, '#2F8F83'],
    [0, 0.24, 0, 3.42, 0.1, 0.78, P.offwhite],
    [0, 0.92, 0, 3.2, 0.08, 0.66, P.offwhite],
  ]
  for (let i = 0; i < 6; i += 1) part.push([-1.35 + i * 0.54, 0.46, 0, 0.42, 0.34, 0.79, P.glass])
  part.push([1.7, 0.44, 0, 0.04, 0.38, 0.6, P.glass], [-1.7, 0.44, 0, 0.04, 0.38, 0.6, P.glass])
  return part
}

function personPart(color) {
  return [
    [0, 0, 0.08, 0.14, 0.2, 0.12, P.navy],
    [0, 0, -0.08, 0.14, 0.2, 0.12, P.navy],
    [0, 0.18, 0, 0.26, 0.32, 0.38, color],
    [0, 0.5, 0, 0.28, 0.26, 0.3, '#C98F6B'],
    [-0.03, 0.7, 0, 0.32, 0.12, 0.34, '#4B2E1E'],
  ]
}

const vehicleParts = { car: carPart, truck: truckPart, bus: busPart, pickup: pickupPart, bike: bikePart, tram: tramPart, person: personPart }
const vehicleGeometry = new Map()

export function createVehicleMesh({ kind, color, dir, size = 0, compact = false }) {
  const key = `${kind}${size}${color}`
  if (!vehicleGeometry.has(key)) vehicleGeometry.set(key, buildGeometry(vehicleParts[kind](color, size)))
  const mesh = new Mesh(vehicleGeometry.get(key), voxelMaterial)
  mesh.castShadow = true
  if (dir < 0) mesh.rotation.y = Math.PI
  if (compact) mesh.scale.x = 0.62
  return mesh
}

let bubbleGeometry = null

/** Floats over the head of someone who has something to say. */
export function createBubbleMesh() {
  bubbleGeometry ??= buildGeometry([
    [0, 1.02, 0, 0.62, 0.36, 0.1, P.offwhite],
    [0, 0.93, 0, 0.12, 0.09, 0.1, P.offwhite],
    ...[-0.18, 0, 0.18].map((x) => [x, 1.15, 0, 0.1, 0.1, 0.14, P.navy]),
  ])
  return new Mesh(bubbleGeometry, voxelMaterial)
}

/** The pedestrian faces away from the camera (-z) by default. */
export function createPlayerMesh(shirt = P.yellow) {
  const sleeve = `#${new Color(shirt).multiplyScalar(0.84).getHexString()}`
  const mesh = new Mesh(
    buildGeometry([
      [-0.1, 0, 0, 0.14, 0.2, 0.16, P.navy],
      [0.1, 0, 0, 0.14, 0.2, 0.16, P.navy],
      [0, 0.18, 0, 0.42, 0.32, 0.28, shirt],
      [-0.25, 0.22, 0, 0.09, 0.24, 0.16, sleeve],
      [0.25, 0.22, 0, 0.09, 0.24, 0.16, sleeve],
      [0, 0.22, 0.2, 0.28, 0.26, 0.14, P.purple],
      [0, 0.5, 0, 0.36, 0.28, 0.32, '#F1C9A0'],
      [0, 0.73, 0, 0.42, 0.14, 0.38, shirt],
      [0, 0.73, -0.22, 0.34, 0.05, 0.14, shirt],
      [0, 0.56, 0.15, 0.4, 0.2, 0.08, '#5A3A26'],
      [-0.09, 0.6, -0.165, 0.06, 0.08, 0.02, P.navy],
      [0.09, 0.6, -0.165, 0.06, 0.08, 0.02, P.navy],
    ]),
    voxelMaterial,
  )
  mesh.castShadow = true
  return mesh
}

export function createGoalMesh() {
  const mesh = new Mesh(
    buildGeometry([
      [0, 0, 0, 0.12, 0.12, 0.12, P.yellow],
      [0, 0.12, 0, 0.28, 0.12, 0.28, P.yellow],
      [0, 0.24, 0, 0.44, 0.3, 0.44, P.yellow],
      [0, 0.33, 0, 0.2, 0.12, 0.46, P.navy],
    ]),
    voxelMaterial,
  )
  mesh.castShadow = true
  return mesh
}

function treePart(seed) {
  const tall = 0.55 + hash(seed) * 0.5
  return [
    [0, 0, 0, 0.2, 0.25, 0.2, P.trunk],
    [0, 0.2, 0, 0.72, tall, 0.72, P.tree],
    [0, 0.2 + tall, 0, 0.5, 0.18, 0.5, P.treeLight],
  ]
}

function bushPart() {
  return [
    [0, 0, 0, 0.66, 0.3, 0.6, P.tree],
    [0.08, 0.3, 0, 0.36, 0.12, 0.36, P.treeLight],
  ]
}

function rockPart() {
  return [
    [0, 0, 0, 0.62, 0.26, 0.54, '#8D8A86'],
    [-0.06, 0.26, 0, 0.36, 0.12, 0.34, '#A5A29D'],
  ]
}

function housePart(seed) {
  const roof = [P.roof, P.roofAlt, P.roofAlt2][Math.floor(hash(seed) * 3)]
  const wall = hash(seed + 2) > 0.5 ? P.house : P.houseAlt
  return [
    [0, 0, 0, 0.84, 0.46, 0.76, wall],
    [0, 0.46, 0, 0.96, 0.13, 0.88, roof],
    [0, 0.59, 0, 0.96, 0.12, 0.6, roof],
    [0, 0.71, 0, 0.96, 0.1, 0.3, roof],
    [0, 0, 0.385, 0.18, 0.3, 0.02, P.navy],
    [-0.27, 0.16, 0.385, 0.16, 0.16, 0.02, P.glass],
    [0.27, 0.16, 0.385, 0.16, 0.16, 0.02, P.glass],
  ]
}

function shopPart(seed, sign = false) {
  const awning = hash(seed) > 0.5 ? P.purple : P.roofAlt
  const part = [
    [0, 0, 0, 1, 0.78, 0.9, P.shop],
    [0, 0.78, 0, 1, 0.08, 0.96, '#BFAF90'],
    [0, 0.06, 0.46, 0.8, 0.34, 0.02, P.glass],
    [0, 0.44, 0.5, 0.96, 0.08, 0.2, awning],
  ]
  if (sign) part.push([0, 0.52, 0.47, 0.92, 0.26, 0.04, P.navy], ...lettering('MART', 0, 0.75, 0.5, 0.045, P.yellow))
  return part
}

function signPart(text) {
  return [
    [0, 0, 0, 0.08, 0.5, 0.08, '#4A5060'],
    [0, 0.44, 0, 0.72, 0.36, 0.06, P.yellow],
    ...lettering(text, 0, 0.75, 0.04, 0.052, P.navy),
  ]
}

/** Tall enough to read over the houses. */
function wayOutPart() {
  return [
    [0, 0, 0, 0.1, 1.1, 0.1, '#4A5060'],
    [0, 1.05, 0, 1.3, 0.52, 0.08, '#1F7A4D'],
    ...lettering('OUT', 0, 1.47, 0.05, 0.065, P.offwhite),
  ]
}

function begButtonPart() {
  return [
    [0, 0, 0, 0.1, 1.05, 0.1, '#4A5060'],
    [0, 0.3, 0.09, 0.24, 0.3, 0.1, P.yellow],
    [0, 0.38, 0.15, 0.1, 0.1, 0.04, P.red],
    [0, 0.98, 0, 0.5, 0.46, 0.2, '#20242E'],
  ]
}

function trafficLightPart() {
  return [
    [0, 0, 0, 0.1, 0.9, 0.1, '#4A5060'],
    [0, 0.8, 0, 0.26, 0.66, 0.2, '#20242E'],
    [0, 1.25, 0.11, 0.15, 0.15, 0.02, '#FF4B3E'],
    [0, 1.05, 0.11, 0.15, 0.15, 0.02, '#4A4326'],
    [0, 0.85, 0.11, 0.15, 0.15, 0.02, '#23402B'],
  ]
}

const SIGNAL_FACES = {
  hand: ['01010', '01111', '11111', '01110'],
  walk: ['00100', '01110', '00100', '01010'],
}
const signalGeometry = new Map()

/** The lit face of a crossing signal: idle and waiting show a hand. */
export function signalFace(state) {
  if (!signalGeometry.has(state)) {
    const color = { idle: '#8A3A2E', wait: '#FF6A3D', walk: '#F4FFF6' }[state]
    const part = []
    SIGNAL_FACES[state === 'walk' ? 'walk' : 'hand'].forEach((line, r) => {
      line.split('').forEach((bit, c) => {
        if (bit === '1') part.push([(c - 2) * 0.08, 1.31 - r * 0.08, 0.11, 0.08, 0.08, 0.02, color])
      })
    })
    signalGeometry.set(state, buildGeometry(part))
  }
  return signalGeometry.get(state)
}

export function createSignalMesh(state = 'idle') {
  return new Mesh(signalFace(state), voxelMaterial)
}

function fencePart() {
  return [
    [0, 0.14, 0, 1, 0.08, 0.06, '#D8C7A6'],
    [0, 0.34, 0, 1, 0.08, 0.06, '#D8C7A6'],
    [-0.33, 0, 0, 0.14, 0.52, 0.09, '#C4B08A'],
    [0, 0, 0, 0.14, 0.52, 0.09, '#C4B08A'],
    [0.33, 0, 0, 0.14, 0.52, 0.09, '#C4B08A'],
  ]
}

function parkedCarPart(seed) {
  // Turned to face the bay, so parked cars never read as moving ones.
  return carPart(CAR_COLORS[Math.floor(hash(seed) * CAR_COLORS.length)]).map(([x, y, z, w, h, d, c]) => [
    z,
    y,
    x * 0.62,
    d,
    h,
    w * 0.62,
    c,
  ])
}

/** Apartments over a shop. */
function flatsPart(seed) {
  const wall = ['#D98F6C', '#E3C48F', '#9DB7C9', '#C9A6B8', '#B5C7A0'][Math.floor(hash(seed) * 5)]
  const part = [
    [0, 0, 0, 1, 0.6, 0.9, P.shop],
    [0, 0.06, 0.46, 0.8, 0.34, 0.02, P.glass],
    [0, 0.46, 0.5, 0.96, 0.08, 0.2, hash(seed + 1) > 0.5 ? P.red : P.roofAlt],
    [0, 0.6, 0, 1, 0.94, 0.9, wall],
    [0, 1.54, 0, 1.02, 0.08, 0.96, P.offwhite],
  ]
  ;[0.7, 1.14].forEach((y) => [-0.25, 0.25].forEach((x) => part.push([x, y, 0.46, 0.24, 0.26, 0.02, P.glass])))
  part.push([-0.25, 0.64, 0.5, 0.3, 0.08, 0.12, P.treeLight])
  return part
}

/** The same building, with the name of the shop on it. */
function namedShopPart(name, seed) {
  return [...flatsPart(seed), [0, 0.44, 0.52, 1, 0.3, 0.12, P.navy], ...lettering(name, 0, 0.7, 0.59, 0.046, P.yellow)]
}

const lampPart = () => [
  [0, 0, 0, 0.09, 1.1, 0.09, '#2F3A36'],
  [0, 1.1, 0, 0.24, 0.22, 0.24, '#FFF1B8'],
  [0, 1.32, 0, 0.3, 0.06, 0.3, '#2F3A36'],
]

const flowersPart = (seed) => [
  [0, 0, 0, 0.7, 0.22, 0.5, '#A8703F'],
  [0, 0.22, 0, 0.6, 0.1, 0.4, P.treeLight],
  ...[-0.2, 0, 0.2].map((x, i) => [x, 0.3, i % 2 ? 0.08 : -0.08, 0.14, 0.12, 0.14, ['#F2A7C3', P.yellow, P.red, P.offwhite][Math.floor(hash(seed + i) * 4)]]),
]

const benchPart = () => [
  [0, 0.22, 0.05, 0.9, 0.08, 0.34, '#A8703F'],
  [0, 0.34, -0.12, 0.9, 0.24, 0.06, '#A8703F'],
  [-0.34, 0, 0.05, 0.08, 0.24, 0.3, '#4A5060'],
  [0.34, 0, 0.05, 0.08, 0.24, 0.3, '#4A5060'],
]

const stallPart = (seed) => [
  // Whoever is selling it.
  ...personPart(CAR_COLORS[Math.floor(hash(seed + 6) * CAR_COLORS.length)]).map(([x, y, z, ...rest]) => [x, y, z - 0.38, ...rest]),
  [0, 0, 0, 0.86, 0.36, 0.5, '#A8703F'],
  ...[-0.26, 0, 0.26].map((x, i) => [x, 0.36, 0, 0.22, 0.1, 0.36, [P.red, P.yellow, P.treeLight][(i + Math.floor(hash(seed) * 3)) % 3]]),
  [-0.4, 0, -0.2, 0.06, 0.95, 0.06, P.offwhite],
  [0.4, 0, -0.2, 0.06, 0.95, 0.06, P.offwhite],
  ...[-0.36, -0.12, 0.12, 0.36].map((x, i) => [x, 0.92, 0, 0.24, 0.08, 0.76, i % 2 ? P.offwhite : hash(seed) > 0.5 ? P.red : P.roofAlt]),
]

/** A table, an umbrella, and somebody who is not in a hurry. */
const cafePart = (seed) => [
  [0.12, 0, 0, 0.08, 0.34, 0.08, '#4A5060'],
  [0.12, 0.34, 0, 0.48, 0.05, 0.48, P.offwhite],
  [0.12, 0.39, 0, 0.05, 0.6, 0.05, '#4A5060'],
  [0.12, 0.98, 0, 0.86, 0.07, 0.8, hash(seed) > 0.5 ? P.red : P.yellow],
  [0.12, 1.05, 0, 0.5, 0.07, 0.46, P.offwhite],
  ...personPart(CAR_COLORS[Math.floor(hash(seed + 2) * CAR_COLORS.length)]).map(([x, y, z, ...rest]) => [x - 0.34, y, z, ...rest]),
]

/** Fills three tiles by two; the tiles around it are solid. */
const fountainPart = () => [
  [0, 0, -0.5, 2.7, 0.3, 1.8, '#C9C2B2'],
  [0, 0.3, -0.5, 2.4, 0.02, 1.5, '#6FB9D9'],
  [0, 0.3, -0.5, 0.4, 0.5, 0.4, '#C9C2B2'],
  [0, 0.8, -0.5, 1.1, 0.12, 0.8, '#C9C2B2'],
  [0, 0.92, -0.5, 0.9, 0.02, 0.6, '#6FB9D9'],
  [0, 0.92, -0.5, 0.14, 0.5, 0.14, '#D8F1FA'],
  [-0.5, 0.32, -0.5, 0.1, 0.55, 0.1, '#D8F1FA'],
  [0.5, 0.32, -0.5, 0.1, 0.55, 0.1, '#D8F1FA'],
]

const planterPart = (seed) => [
  [0, 0, 0, 0.8, 0.24, 0.8, '#C9C2B2'],
  [0, 0.24, 0, 0.66, 0.02, 0.66, P.trunk],
  ...treePart(seed).map(([x, y, z, w, h, d, color]) => [x, y + 0.24, z, w * 0.9, h, d * 0.9, color]),
]

const POLE = 1.75
const polePart = () => [
  [0, 0, 0, 0.26, 0.1, 0.26, '#2F3A36'],
  [0, 0, 0, 0.08, POLE, 0.08, '#2F3A36'],
]

/** Flags on a string, from this pole to another one six tiles east. */
function buntingPart() {
  const part = polePart()
  const flags = 18
  for (let i = 0; i < flags; i += 1) {
    const t = (i + 0.5) / flags
    const y = POLE - 0.08 - 1.6 * t * (1 - t)
    const color = [P.red, P.offwhite, P.yellow, '#4A90D9', P.offwhite, P.purple][i % 6]
    part.push([t * 6, y, 0, 6 / flags, 0.03, 0.03, '#4A5060'], [t * 6, y - 0.12, 0, 0.2, 0.12, 0.03, color], [t * 6, y - 0.2, 0, 0.1, 0.08, 0.03, color])
  }
  return part
}

const mailboxPart = () => [
  [0.1, 0, 0.1, 0.42, 0.1, 0.36, '#2F3A36'],
  [0.1, 0.1, 0.1, 0.46, 0.5, 0.4, P.roofAlt],
  [0.1, 0.6, 0.1, 0.38, 0.1, 0.34, P.roofAlt],
  [0.1, 0.46, 0.31, 0.3, 0.05, 0.02, P.navy],
  [0.1, 0.24, 0.31, 0.22, 0.12, 0.02, P.offwhite],
]

const parcelsPart = () => [
  [-0.14, 0, 0, 0.46, 0.3, 0.42, '#C99A62'],
  [-0.14, 0.3, 0, 0.1, 0.01, 0.42, P.offwhite],
  [0.26, 0, 0.1, 0.28, 0.2, 0.28, '#B98A54'],
  [-0.1, 0.31, 0, 0.3, 0.2, 0.28, '#D8AE78'],
  [-0.1, 0.51, 0, 0.08, 0.01, 0.28, P.red],
]

const ducksPart = () =>
  [[-0.22, 0.1, '#F4F1E9'], [0.2, -0.18, '#8B5A3C'], [0.24, 0.26, P.yellow]].flatMap(([x, z, color], i) => {
    const size = i === 2 ? 0.7 : 1
    return [
      [x, 0, z, 0.26 * size, 0.14 * size, 0.18 * size, color],
      [x + 0.1 * size, 0.12 * size, z, 0.12 * size, 0.16 * size, 0.12 * size, color],
      [x + 0.19 * size, 0.18 * size, z, 0.08 * size, 0.04, 0.08 * size, '#E8862C'],
    ]
  })

const swingPart = () => [
  [-0.44, 0, 0, 0.08, 1.05, 0.08, P.red],
  [0.44, 0, 0, 0.08, 1.05, 0.08, P.red],
  [0, 1.05, 0, 0.98, 0.08, 0.08, P.red],
  [-0.12, 0.28, 0, 0.03, 0.78, 0.03, '#4A5060'],
  [0.12, 0.28, 0, 0.03, 0.78, 0.03, '#4A5060'],
  [0, 0.24, 0, 0.32, 0.05, 0.2, P.yellow],
]

const dogPart = () => [
  ...[[-0.18, 0.09], [-0.18, -0.09], [0.16, 0.09], [0.16, -0.09]].map(([x, z]) => [x, 0, z, 0.08, 0.16, 0.08, '#8B5A3C']),
  [0, 0.14, 0, 0.5, 0.22, 0.28, '#A8703F'],
  [0.26, 0.3, 0, 0.26, 0.24, 0.26, '#A8703F'],
  [0.42, 0.32, 0, 0.12, 0.1, 0.16, P.offwhite],
  [0.22, 0.52, 0.09, 0.08, 0.08, 0.06, '#6B4A2B'],
  [0.22, 0.52, -0.09, 0.08, 0.08, 0.06, '#6B4A2B'],
  [-0.28, 0.3, 0, 0.06, 0.2, 0.06, '#A8703F'],
]

const GROUND = { grass: 0, dirt: -0.04, sidewalk: 0.05, road: -0.1, parking: -0.1, bike: -0.02, tram: -0.04, plaza: 0.05, water: -0.2 }
const PAVING = { bike: '#5FA37C', tram: '#A7A296', plaza: '#D29A76', water: '#5FAFD0' }

export function groundHeight(surface) {
  return GROUND[surface] ?? 0
}

export const PROPS = {
  tree: treePart,
  bush: bushPart,
  rock: rockPart,
  house: housePart,
  shop: shopPart,
  mart: (seed) => shopPart(seed, true),
  fence: fencePart,
  parked: parkedCarPart,
  begButton: begButtonPart,
  trafficLight: trafficLightPart,
  trafficPole: () => [
    [0, 0, 0, 0.09, 1.1, 0.09, '#4A5060'],
    [0, 0.95, 0, 0.2, 0.34, 0.2, '#20242E'],
    [0, 1.29, 0, 0.24, 0.05, 0.24, P.yellow],
  ],
  wayOut: wayOutPart,
  endSign: () => signPart('END'),
  flats: flatsPart,
  lamp: lampPart,
  flowers: flowersPart,
  bench: benchPart,
  stall: stallPart,
  cafe: cafePart,
  fountain: fountainPart,
  ducks: ducksPart,
  planter: planterPart,
  pole: polePart,
  bunting: buntingPart,
  mailbox: mailboxPart,
  parcels: parcelsPart,
  swing: swingPart,
  dog: dogPart,
  ...Object.fromEntries(['BREAD', 'BOOKS', 'HAIR', 'MAIL', 'FOOD'].map((name) => [`shop${name}`, (seed) => namedShopPart(name, seed)])),
  tramStop: () => [
    [-0.4, 0, 0, 0.08, 0.6, 0.08, '#4A5060'],
    [-0.4, 0.56, 0, 0.98, 0.36, 0.06, '#2F8F83'],
    ...lettering('TRAM', -0.4, 0.87, 0.04, 0.05, P.offwhite),
  ],
  busStop: () => signPart('BUS').map(([x, ...rest]) => [x - 0.3, ...rest]),
}

export function groundColor(surface, index, outside) {
  const even = index % 2 === 0
  if (surface === 'grass') {
    if (outside) return even ? '#6A964E' : '#648F49'
    return even ? '#8CC265' : '#84B95E'
  }
  if (surface === 'dirt') return outside ? '#836C4E' : '#A0865F'
  if (surface === 'sidewalk') return outside ? '#B5AE9F' : '#D9D3C5'
  if (surface === 'parking') return outside ? '#5D6370' : '#717887'
  if (PAVING[surface]) return PAVING[surface]
  return outside ? '#484D58' : '#565C68'
}

function slab(part, surface, index, from, to, z, outside) {
  const top = groundHeight(surface)
  part.push([(from + to) / 2, -0.6, z, to - from, top + 0.6, 1, groundColor(surface, index, outside)])
}

function laneMarkings(part, line, z, from, to) {
  const y = groundHeight('road')
  if (line === 'edge') part.push([(from + to) / 2, y, z, to - from, 0.012, 0.06, P.offwhite])
  if (line === 'median') {
    part.push([(from + to) / 2, y, z - 0.06, to - from, 0.012, 0.05, P.yellow])
    part.push([(from + to) / 2, y, z + 0.06, to - from, 0.012, 0.05, P.yellow])
  }
  if (line === 'dash') {
    for (let x = Math.ceil(from); x < to; x += 2) part.push([x, y, z, 0.8, 0.012, 0.05, '#D5D2CA'])
  }
}

/**
 * Build one strip of the world.
 * cells: [{ surface, prop, crosswalk }] for each playable column.
 * side: { surface, props } describes what continues past both edges.
 * lines: { near, far } lane paint on the camera-side and far edges.
 */
export function createRowMesh({ index, z, cells, side, lines = {} }) {
  const part = []
  const cols = cells.length
  const seedAt = (col) => index * 31 + col * 7

  let runStart = 0
  for (let col = 1; col <= cols; col += 1) {
    if (col === cols || cells[col].surface !== cells[runStart].surface) {
      slab(part, cells[runStart].surface, index, runStart - 0.5, col - 0.5, z, false)
      runStart = col
    }
  }
  slab(part, side.surface, index, -SIDE - 0.5, -0.5, z, true)
  slab(part, side.surface, index, cols - 0.5, cols + SIDE - 0.5, z, true)

  cells.forEach((cell, col) => {
    const y = groundHeight(cell.surface)
    if (cell.prop) place(part, PROPS[cell.prop](seedAt(col)), col, y, z)
    if (cell.crosswalk) {
      ;[-0.36, -0.12, 0.12, 0.36].forEach((dx) => part.push([col + dx, y, z, 0.13, 0.016, 0.8, P.offwhite]))
    }
    if (cell.surface === 'sidewalk') part.push([col - 0.5, y, z, 0.03, 0.006, 1, '#B8B1A2'])
    // Two tones of tile, so a big square is not one flat colour.
    if (cell.surface === 'plaza') {
      ;[-0.25, 0.25].forEach((dx) =>
        [-0.25, 0.25].forEach((dz) => part.push([col + dx, y, z + dz, 0.46, 0.006, 0.46, dx * dz > 0 ? '#DBA685' : '#D6A07E'])),
      )
    }
    if (cell.surface === 'parking') part.push([col - 0.5, y, z, 0.05, 0.012, 0.9, P.offwhite])
    if (cell.surface === 'grass' && !cell.prop && hash(seedAt(col) + 5) > 0.72) {
      const flower = hash(seedAt(col) + 9) > 0.5 ? P.offwhite : '#F2A7C3'
      part.push([col + hash(col + index) * 0.5 - 0.25, y, z + 0.2, 0.08, 0.09, 0.08, flower])
    }
  })

  if (side.surface === 'tram') {
    const y = groundHeight('tram')
    ;[-0.24, 0.24].forEach((dz) => part.push([(cols - 1) / 2, y, z + dz, cols + SIDE * 2, 0.02, 0.05, '#5B5F6B']))
  }

  if (side.props?.length) {
    const y = groundHeight(side.surface)
    for (let i = 1; i <= SIDE; i += 1) {
      ;[-i, cols - 1 + i].forEach((col) => {
        const roll = hash(seedAt(col) + 3)
        if (roll < (side.density ?? 0.5)) {
          const prop = side.props[Math.floor(hash(seedAt(col) + 4) * side.props.length)]
          place(part, PROPS[prop](seedAt(col)), col, y, z)
        }
      })
    }
  }

  laneMarkings(part, lines.near, z + (lines.near === 'edge' ? 0.44 : 0.5), -SIDE - 0.5, cols + SIDE - 0.5)
  laneMarkings(part, lines.far, z - 0.44, -SIDE - 0.5, cols + SIDE - 0.5)

  const mesh = new Mesh(buildGeometry(part), voxelMaterial)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
