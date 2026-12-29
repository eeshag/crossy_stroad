import { hash } from '../models.js'
import { STORE_IDS } from './stores.js'

/**
 * An endless grid of city blocks. Each repeating cell is PERIOD tiles square:
 * an eight-lane road along its south and west edges, then a block with a
 * sidewalk ring around it. x runs east and y runs north.
 */
export const ROAD = 8
export const PERIOD = 20
const RING_NEAR = ROAD
const RING_FAR = PERIOD - 1

export function wrap(n) {
  return ((n % PERIOD) + PERIOD) % PERIOD
}

/** Stable random number in [0, 1) for a pair of coordinates. */
export function noise(x, y, salt, seed) {
  return hash(x * 12.7 + y * 45.3 + salt * 7.1 + seed)
}

/** Lot columns where cars cross the front sidewalk to leave and arrive. */
export const DRIVEWAYS = { exit: 1, entry: 8 }

const parking = { surface: 'parking' }
// A parked car that lots.js animates, because it is about to back out.
const backer = { surface: 'parking', solid: true, backer: true }
const grass = { surface: 'grass' }
const solid = (surface, prop) => ({ surface, prop, solid: true })

/** Rows of the lot that cars drive along; see lots.js for the loops. */
function lotCell(ix, iy, roll, gap) {
  // Hedges down both sides, so the only way in is from the front.
  if (ix === 0 || ix === 9) return solid('grass', 'bush')
  const outerLoop = ix === 1 || ix === 8 || iy === 1 || iy === 7
  const innerLoop = (iy === 3 || iy === 5) || (iy === 4 && (ix === 3 || ix === 6))
  if (outerLoop || innerLoop) return parking
  if (iy === 4) return ix === gap || ix === 2 || ix === 7 ? parking : roll < 0.35 ? backer : solid('parking', 'parked')
  if (ix !== gap && roll < 0.24) return backer
  return ix !== gap && roll < 0.62 ? solid('parking', 'parked') : parking
}

export const isLot = (type) => type === 'bigBox' || type === 'overflowParking'
/** The store's front door, as an offset into the block's interior. */
export const DOOR = { ix: 5, iy: 7 }

// Each block type fills a 10 by 10 interior. ix runs east, iy runs north.
const BLOCKS = {
  bigBox(ix, iy, roll, gap, store) {
    if (iy >= 8) {
      const surface = store === 'park' ? 'grass' : 'sidewalk'
      if (ix === 0 || ix === 9) return solid(surface, 'bush')
      // One cell holds the whole building; see stores.js.
      return ix === DOOR.ix && iy === 8 ? { ...solid(surface), store } : solid(surface)
    }
    return lotCell(ix, iy, roll, gap)
  },
  overflowParking(ix, iy, roll, gap) {
    if (iy >= 8) return iy === 9 && roll < 0.8 ? solid('parking', 'parked') : parking
    return lotCell(ix, iy, roll, gap)
  },
  stripMall(ix, iy, roll) {
    if (iy === 4) return ix === 8 ? { surface: 'sidewalk' } : solid('sidewalk', 'shop')
    if (iy > 4) return roll < 0.3 ? solid('grass', 'bush') : grass
    return iy !== 1 && roll < 0.55 ? solid('parking', 'parked') : parking
  },
  houses(ix, iy, roll) {
    if (iy % 3 === 1 && ix % 2 === 0) return solid('grass', 'house')
    if (iy === 3 && ix !== 3) return solid('grass', 'fence')
    return roll < 0.14 ? solid('grass', 'tree') : grass
  },
  vacant(ix, iy, roll) {
    return roll < 0.16 ? solid('dirt', roll < 0.08 ? 'rock' : 'bush') : { surface: 'dirt' }
  },
  park(ix, iy, roll) {
    return roll < 0.3 ? solid('grass', 'tree') : grass
  },
}

function blockType(roll) {
  if (roll < 0.42) return 'bigBox'
  if (roll < 0.56) return 'stripMall'
  if (roll < 0.72) return 'houses'
  if (roll < 0.88) return 'overflowParking'
  if (roll < 0.94) return 'vacant'
  return 'park'
}

/** `chain` turns every store into a mart; `buttons` puts one at every corner. */
export function createCity(seed, { chain = false, buttons = false } = {}) {
  function cellAt(x, y) {
    const mx = wrap(x)
    const my = wrap(y)
    if (mx < ROAD || my < ROAD) return { surface: 'road' }
    const bx = Math.floor(x / PERIOD)
    const by = Math.floor(y / PERIOD)
    const onX = mx === RING_NEAR || mx === RING_FAR
    const onY = my === RING_NEAR || my === RING_FAR
    if (onX || onY) {
      if (my === RING_NEAR && isLot(typeAt(bx, by)) && Object.values(DRIVEWAYS).includes(mx - ROAD - 1)) {
        return { surface: 'parking' }
      }
      // Some sides of a block never got a sidewalk. Corners always did.
      const side = onX ? mx : my + PERIOD
      const missing = !(onX && onY) && noise(bx, by, side, seed) < 0.28
      return { surface: missing ? 'dirt' : 'sidewalk' }
    }
    const type = typeAt(bx, by)
    const ix = mx - ROAD - 1
    const iy = my - ROAD - 1
    // Button posts stand in the corners of the block, beside the sidewalk.
    if ((ix === 0 || ix === 9) && (iy === 0 || iy === 9)) {
      if (hasButton(bx + (ix ? 1 : 0), by + (iy ? 1 : 0))) return solid('sidewalk', 'begButton')
    }
    // Every row of parked cars has one gap to squeeze through.
    const gap = 2 + Math.floor(noise(bx * 3 + Math.floor(iy / 2), by, 3, seed) * 6)
    return BLOCKS[type](ix, iy, noise(x, y, 2, seed), gap, storeAt(bx, by))
  }

  function typeAt(bx, by) {
    return blockType(noise(bx, by, 1, seed))
  }

  /** Which store a bigBox block has. */
  function storeAt(bx, by) {
    return chain ? 'mart' : STORE_IDS[Math.floor(noise(bx, by, 11, seed) * STORE_IDS.length)]
  }

  /** Some intersections only show a walk signal if you ask for one. */
  function hasButton(bx, by) {
    return buttons || noise(bx, by, 9, seed) < 0.45
  }

  return { cellAt, typeAt, storeAt, hasButton }
}
