import { PALETTE as P } from '../palette.js'
import { lettering, textWidth } from '../voxel.js'

// Parts are centred on the building, with z = 0 on its front row of tiles.
// The door is half a tile right of centre, where the parking lot aisle ends.
const WIDTH = 7.9
const DOOR = 0.5
const ROOF = 0.98
const STEEL = '#4A5060'

/** A square wheel, seen from the front. */
function wheel(x, y, size, color) {
  const edge = size / 2 - 0.05
  return [
    [x, y, 0.2, size, 0.1, 0.1, color],
    [x, y + size - 0.1, 0.2, size, 0.1, 0.1, color],
    [x - edge, y, 0.2, 0.1, size, 0.1, color],
    [x + edge, y, 0.2, 0.1, size, 0.1, color],
  ]
}

const STORES = {
  mart: { sign: 'MART', wall: P.shop, board: P.navy, ink: P.yellow, trim: P.roofAlt },
  coffee: {
    sign: 'COFFEE',
    wall: '#A9784F',
    board: '#4B2E1E',
    ink: '#FFF3DC',
    trim: '#4B2E1E',
    door: false,
    extras: [
      [3.35, ROOF, 0, 0.7, 0.85, 0.7, '#FFFFFF'],
      [3.35, ROOF + 0.25, 0, 0.74, 0.32, 0.74, '#C98B4F'],
      [3.35, ROOF + 0.85, 0, 0.8, 0.14, 0.8, '#4B2E1E'],
    ],
  },
  pharmacy: {
    sign: 'PHARMACY',
    size: 0.17,
    wall: '#F4F1E9',
    board: '#FFFFFF',
    ink: '#C8322B',
    trim: '#C8322B',
    extras: [
      [3.45, ROOF + 0.35, 0.2, 0.9, 0.3, 0.2, '#2FA35B'],
      [3.45, ROOF + 0.05, 0.2, 0.3, 0.9, 0.2, '#2FA35B'],
    ],
  },
  library: {
    sign: 'LIBRARY',
    wall: '#D9CDB4',
    board: '#EFE7D6',
    ink: '#3B4A6B',
    trim: '#EFE7D6',
    extras: [-3.7, -2.7, -1.7, -0.4, 1.4, 2.7, 3.7].map((x) => [x, 0, 0.56, 0.2, 0.74, 0.2, '#FFFDF6']),
  },
  haircuts: {
    sign: 'HAIRCUTS',
    size: 0.17,
    wall: '#F3C9D3',
    board: '#8C2F55',
    ink: '#FFFFFF',
    trim: '#8C2F55',
    // A barber pole beside the door.
    extras: ['#D8342C', '#FFFFFF', '#2F5FB3', '#FFFFFF', '#D8342C'].map((color, i) => [1.2, 0.08 + i * 0.13, 0.57, 0.18, 0.13, 0.18, color]),
  },
  post: {
    sign: 'POST OFFICE',
    size: 0.15,
    wall: '#E7E3DA',
    board: '#24478F',
    ink: '#FFFFFF',
    trim: '#C8322B',
    extras: [
      [-0.5, 0, 0.56, 0.32, 0.44, 0.24, '#24478F'],
      [-0.5, 0.44, 0.56, 0.26, 0.08, 0.24, '#24478F'],
      [-3.8, ROOF, 0, 0.07, 1.7, 0.07, STEEL],
      [-3.4, ROOF + 1.35, 0, 0.75, 0.12, 0.04, '#C8322B'],
      [-3.4, ROOF + 1.23, 0, 0.75, 0.12, 0.04, '#FFFFFF'],
      [-3.4, ROOF + 1.11, 0, 0.75, 0.12, 0.04, '#C8322B'],
    ],
  },
  transit: {
    sign: 'BUS PASS',
    size: 0.17,
    wall: '#C9D3D9',
    board: '#1F6F5C',
    ink: '#FFFFFF',
    trim: '#1F6F5C',
    extras: [
      [3.45, ROOF + 0.1, 0.1, 0.95, 0.5, 0.4, P.yellow],
      [3.45, ROOF + 0.32, 0.31, 0.8, 0.18, 0.02, P.glass],
      [3.18, ROOF, 0.1, 0.18, 0.16, 0.46, '#20242E'],
      [3.72, ROOF, 0.1, 0.18, 0.16, 0.46, '#20242E'],
    ],
  },
  shoes: {
    sign: 'SHOES',
    wall: '#E9D8C3',
    board: '#E0662B',
    ink: '#FFFFFF',
    trim: '#E0662B',
    extras: [
      [3.05, ROOF, 0.1, 1.3, 0.14, 0.5, '#FFFFFF'],
      [2.75, ROOF + 0.14, 0.1, 0.7, 0.5, 0.46, '#D8342C'],
      [3.35, ROOF + 0.14, 0.1, 0.66, 0.24, 0.46, '#D8342C'],
      [3.0, ROOF + 0.4, 0.34, 0.3, 0.08, 0.02, '#FFFFFF'],
    ],
  },
  bikes: {
    sign: 'BIKES',
    wall: '#CFE3DF',
    board: '#127C86',
    ink: '#FFFFFF',
    trim: '#127C86',
    extras: [
      ...wheel(2.7, ROOF, 0.56, '#20242E'),
      ...wheel(3.55, ROOF, 0.56, '#20242E'),
      [3.12, ROOF + 0.28, 0.2, 0.85, 0.09, 0.09, '#D8342C'],
      [3.12, ROOF + 0.6, 0.2, 0.6, 0.09, 0.09, '#D8342C'],
      [2.86, ROOF + 0.28, 0.2, 0.09, 0.5, 0.09, '#D8342C'],
      [3.4, ROOF + 0.28, 0.2, 0.09, 0.6, 0.09, '#D8342C'],
      [2.86, ROOF + 0.78, 0.2, 0.28, 0.08, 0.14, '#20242E'],
    ],
  },
  gym: {
    sign: 'GYM',
    wall: '#8B919E',
    board: '#20242E',
    ink: '#FF5A4D',
    trim: '#FF5A4D',
    extras: [
      [2.8, ROOF + 0.4, 0.1, 1.7, 0.1, 0.1, '#D5D2CA'],
      ...[2.1, 3.5].map((x) => [x, ROOF, 0.1, 0.2, 0.9, 0.6, '#20242E']),
      ...[2.32, 3.28].map((x) => [x, ROOF + 0.15, 0.1, 0.14, 0.6, 0.42, '#FF5A4D']),
    ],
  },
  park: { sign: 'PARK' },
}

export const STORE_IDS = Object.keys(STORES)

/** Trees and one bench, with a view of the parking lot. */
function parkPart() {
  const part = []
  ;[-3.5, -2.3, 2.6, 3.6].forEach((x, i) => {
    const z = i % 2 ? -0.1 : -0.9
    part.push([x, 0, z, 0.2, 0.3, 0.2, P.trunk], [x, 0.25, z, 0.8, 0.75, 0.8, P.tree], [x, 1, z, 0.55, 0.18, 0.55, P.treeLight])
  })
  part.push(
    [DOOR, 0.24, 0.2, 1.3, 0.08, 0.34, '#A8703F'],
    [DOOR, 0.36, 0.04, 1.3, 0.26, 0.06, '#A8703F'],
    [DOOR - 0.5, 0, 0.2, 0.08, 0.26, 0.3, STEEL],
    [DOOR + 0.5, 0, 0.2, 0.08, 0.26, 0.3, STEEL],
    [-1.2, 0, -0.9, 0.12, 0.9, 0.12, P.trunk],
    [1.7, 0, -0.9, 0.12, 0.9, 0.12, P.trunk],
    [0.25, 0.75, -0.85, 3.7, 1.15, 0.14, '#2F6B3A'],
    ...lettering('PARK', 0.25, 1.83, -0.77, 0.2, '#FFFFFF'),
  )
  return part
}

/** A whole store, eight tiles wide, with a sign you can read from the road. */
export function storePart(id) {
  const { sign, size = 0.2, wall, board, ink, trim, door = true, extras = [] } = STORES[id]
  if (id === 'park') return parkPart()
  const letters = textWidth(sign) * size
  const windows = [-3.2, -2.2, -1.2, 2, 3.1]
  if (!door) windows.push(DOOR)
  return [
    [0, 0, -0.5, WIDTH, 0.9, 1.9, wall],
    [0, 0.9, -0.5, WIDTH, 0.08, 1.9, trim],
    ...windows.map((x) => [x, 0.14, 0.46, 0.8, 0.44, 0.03, P.glass]),
    ...(door ? [[DOOR, 0, 0.46, 0.8, 0.64, 0.03, P.navy]] : []),
    [0, 0.72, 0.53, WIDTH, 0.1, 0.24, trim],
    [0, 0.9, 0.38, letters + 0.6, 1.24, 0.18, board],
    ...lettering(sign, 0, 1.52 + size * 2.5, 0.48, size, ink),
    ...extras,
  ]
}
