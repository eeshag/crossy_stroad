import { FEET_PER_TILE, findWalk, readStreet } from '../game/streetMap.js'
import { STREETS } from './streets.js'

// What each vote did to the model street, a little longer than the headline.
const DETAILS = {
  'car-dependency': {
    approved: 'The new grocery is on the same side of the big road as the houses, so buying milk no longer means crossing four lanes and a parking lot. Kids have been sent out for eggs and have come back.',
    denied: 'The only store is still across four lanes and a parking lot. Anyone too young, too old or too broke to drive can wait for someone who does.',
  },
  'urban-sprawl': {
    approved: 'The new homes share one row near the sidewalk, and the woods behind them stay woods. Friends now live down the block instead of across a road.',
    denied: 'Houses keep spreading out, each on its own large lawn. Every trip stays long, and there are too few people on any street to fill a bus.',
  },
  stroads: {
    approved: 'The road went from six lanes to two, and the parking in front became trees and sidewalk. The new crosswalk is straight across from the pharmacy.',
    denied: 'Six fast lanes still run between one row of shops and the next, with no crosswalk. Drivers do not like it either, since everyone is turning into a driveway.',
  },
  'parking-minimums': {
    approved: 'The store moved up to the sidewalk and put a smaller lot out back. The land it no longer needed for parking became houses.',
    denied: 'The store must keep a space for every shopper who might ever come. Most sit empty, and people on foot walk past all of them.',
  },
  'induced-demand': {
    approved: 'The road went from four lanes to ten. The easier drive brought out more drivers, traffic is as slow as before, and the houses along the road are gone.',
    denied: 'The road stays at four lanes. Traffic is still slow, but it would have been slow with ten, and the houses next to it are still there.',
  },
  'transit-frequency': {
    approved: 'Miss one bus and another is right behind it. People have stopped planning their day around the schedule, and some have stopped driving.',
    denied: 'Miss the bus and you will watch a lot of cars go by before the next one. Most people who can drive will, which is then used as proof that nobody rides the bus.',
  },
  'pedestrian-infrastructure': {
    approved: 'The walk is about as long as it was, but it is now on a sidewalk the whole way. A crosswalk and an island split the road into two short crossings.',
    denied: 'The sidewalk still stops at a sign that says so. Walkers go on through the grass, then cross four fast lanes in one go.',
  },
  walkability: {
    approved: 'The road is half as wide and slower, with trees on both sides. The long fence is gone, so nobody has to walk around it to get bread.',
    denied: 'It is still a dirt path, a long fence and four fast lanes to the bakery. There is no shade for any of it.',
  },
  'mixed-use': {
    approved: 'The cafe opened a few doors down from the houses. No road to cross, no parking lot, and the owner knows everyone by name.',
    denied: 'Homes stay on one side of the fence and shops on the other. Coffee takes a trip around the fence, over four lanes and through a parking lot.',
  },
  'street-connectivity': {
    approved: 'One opening in the fence did what no road project has. The store was always right there, and now the walk is about as short as it looks.',
    denied: 'The store is just over the fence, and walkers must go all the way around to reach it. Many drive to a place they can see from bed.',
  },
}

// Seconds between buses on the model street, as its page reports them.
const BUS = { now: 20, proposed: 4 }

function measure(id, version) {
  const street = readStreet(STREETS[id][version].map)
  const walk = findWalk(street)
  const lanes = walk.filter(({ row }) => street.rows[row].traffic)
  return { feet: walk.length * FEET_PER_TILE, lanes: new Set(lanes.map(({ row }) => row)).size }
}

const changes = (vote) => vote === 'approved'

/** One vote's story: { detail, label, was, now, could }. */
export function effectOf(id, vote) {
  const { goal } = STREETS[id]
  const read = (version) => (goal ? `${measure(id, version).feet}\u00a0ft` : `${BUS[version]}\u00a0seconds`)
  return {
    detail: DETAILS[id][vote],
    label: goal ? `Walk to ${goal}` : 'Time between buses',
    was: read('now'),
    now: read(changes(vote) ? 'proposed' : 'now'),
    could: read('proposed'),
  }
}

/** All the walks in town added together, before and after the votes. */
export function townTotals(votes) {
  const totals = { was: { feet: 0, lanes: 0 }, now: { feet: 0, lanes: 0 } }
  Object.keys(STREETS).forEach((id) => {
    if (!STREETS[id].goal) return
    const was = measure(id, 'now')
    const now = changes(votes[id]) ? measure(id, 'proposed') : was
    ;['feet', 'lanes'].forEach((unit) => {
      totals.was[unit] += was[unit]
      totals.now[unit] += now[unit]
    })
  })
  return totals
}
