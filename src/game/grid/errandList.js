import { ERRANDS } from '../../data/errands.js'
import { diceFor } from '../../lib/dice.js'
import { createCity } from './city.js'

/** The city for a seed, or a new one every time without a seed. */
export function cityFor(seed, rules) {
  const number = Math.floor(diceFor(seed)('city').random() * 1000)
  return { number, city: createCity(number, rules) }
}

/**
 * The next thing to do, after `score` errands, starting from block `here`.
 * Picks a store this far away, or a little farther if there are none, and then
 * something to do there.
 */
export function nextErrand({ city, dice, here, score, last, rules }) {
  let stores = []
  for (let reach = rules.reach ?? Math.min(3, 1 + Math.floor(score / 3)); !stores.length; reach += 1) {
    const blocks = []
    for (let east = -reach; east <= reach; east += 1) {
      const north = reach - Math.abs(east)
      blocks.push({ x: here.x + east, y: here.y + north })
      if (north) blocks.push({ x: here.x + east, y: here.y - north })
    }
    stores = blocks.filter(({ x, y }) => city.typeAt(x, y) === 'bigBox' && (rules.chain || city.storeAt(x, y) !== last?.store))
  }
  const block = dice.pick(stores)
  const errand = rules.chain
    ? { ...dice.pick(ERRANDS.filter(({ item }) => item !== last?.item)), place: 'the MegaMart' }
    : dice.pick(ERRANDS.filter(({ store }) => store === city.storeAt(block.x, block.y)))
  return { block, errand }
}

/** A daily challenge's errands, in order, before anyone has run them. */
export function dailyErrands(seed, rules) {
  const { city } = cityFor(seed, rules)
  const dice = diceFor(seed)('errands')
  const list = []
  let here = { x: 0, y: 0 }
  while (list.length < rules.errands) {
    const { block, errand } = nextErrand({ city, dice, here, score: list.length, last: list.at(-1), rules })
    list.push(errand)
    here = block
  }
  return list
}
