import { Mesh } from 'three'
import { groundColor, groundHeight, hash, PROPS } from '../models.js'
import { PALETTE as P } from '../palette.js'
import { buildGeometry, place, voxelMaterial } from '../voxel.js'
import { PERIOD, ROAD } from './city.js'
import { storePart } from './stores.js'

const LAST = PERIOD - 1
const PAINT = 0.012

/** Lane paint for one road, mid-block only, on either axis. */
function paintRoad(part, axis) {
  const y = groundHeight('road')
  const from = ROAD + 0.6
  const to = LAST - 0.6
  const stripe = (start, end, across, width, color) => {
    const middle = (start + end) / 2
    if (axis === 'h') part.push([middle, y, -across, end - start, PAINT, width, color])
    else part.push([across, y, -middle, width, PAINT, end - start, color])
  }
  const half = ROAD / 2
  stripe(from, to, half - 0.56, 0.05, P.yellow)
  stripe(from, to, half - 0.44, 0.05, P.yellow)
  stripe(from, to, -0.42, 0.05, P.offwhite)
  stripe(from, to, ROAD - 0.58, 0.05, P.offwhite)
  for (let at = from + 0.2; at < to - 0.8; at += 1.7) {
    for (let lane = 1; lane < ROAD; lane += 1) {
      if (lane !== half) stripe(at, at + 0.8, lane - 0.5, 0.05, '#D5D2CA')
    }
  }
  // Stop lines, across the lanes that approach each crosswalk.
  const middle = (half - 1) / 2
  const bar = (at, low) => {
    if (axis === 'h') part.push([at, y, -(low + middle), 0.12, PAINT, half - 0.2, P.offwhite])
    else part.push([low + middle, y, -at, half - 0.2, PAINT, 0.12, P.offwhite])
  }
  bar(LAST - 0.62, axis === 'h' ? 0 : half)
  bar(ROAD + 0.62, axis === 'h' ? half : 0)
}

/** One repeating piece of the city: a road on two sides and a block. */
export function createChunkMesh(city, origin) {
  const part = []
  for (let y = 0; y < PERIOD; y += 1) {
    const cells = Array.from({ length: PERIOD }, (_, x) => city.cellAt(origin.x + x, origin.y + y))
    let start = 0
    for (let x = 1; x <= PERIOD; x += 1) {
      if (x < PERIOD && cells[x].surface === cells[start].surface) continue
      const { surface } = cells[start]
      const width = x - start
      const color = groundColor(surface, y, false)
      part.push([start - 0.5 + width / 2, -0.6, -y, width, groundHeight(surface) + 0.6, 1, color])
      start = x
    }
    cells.forEach(({ surface, prop, store }, x) => {
      const height = groundHeight(surface)
      if (prop) place(part, PROPS[prop](Math.floor(hash(origin.x + x + (origin.y + y) * 3.7) * 1000)), x, height, -y)
      // The door is right of the building's centre by half a tile.
      if (store) place(part, storePart(store), x - 0.5, height, -y)
      if (surface === 'sidewalk' && !prop) part.push([x - 0.5, height, -y, 0.03, 0.006, 1, '#B8B1A2'])
      if (surface === 'parking') part.push([x - 0.5, height, -y, 0.05, PAINT, 0.9, P.offwhite])
    })
  }
  paintRoad(part, 'h')
  paintRoad(part, 'v')
  // Signal poles stand on the outer corners of the sidewalk, out of the way.
  place(part, PROPS.trafficPole(), ROAD - 0.32, groundHeight('sidewalk'), -(ROAD - 0.32))
  place(part, PROPS.trafficPole(), LAST + 0.32, groundHeight('sidewalk'), -(LAST + 0.32))

  const mesh = new Mesh(buildGeometry(part), voxelMaterial)
  mesh.position.set(origin.x, 0, -origin.y)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

const crosswalks = new Map()

/** The two crosswalks over the 'h' or 'v' road at a chunk's intersection. */
function crosswalkGeometry(axis, walk) {
  const key = `${axis}${walk}`
  if (!crosswalks.has(key)) {
    const color = walk ? '#FFFFFF' : '#E8622C'
    const y = groundHeight('road')
    const part = []
    ;[-1, ROAD].forEach((at) => {
      for (let lane = 0; lane < ROAD; lane += 1) {
        ;[-0.36, -0.12, 0.12, 0.36].forEach((offset) => {
          if (axis === 'h') part.push([at + offset, y, -lane, 0.14, 0.018, 0.8, color])
          else part.push([lane, y, -(at + offset), 0.8, 0.018, 0.14, color])
        })
      }
    })
    crosswalks.set(key, buildGeometry(part))
  }
  return crosswalks.get(key)
}

export function createCrosswalkMesh(axis) {
  const mesh = new Mesh(crosswalkGeometry(axis, false), voxelMaterial)
  mesh.receiveShadow = true
  return mesh
}

/** White means walk, orange means wait. */
export function setCrosswalk(mesh, axis, walk) {
  mesh.geometry = crosswalkGeometry(axis, walk)
}
