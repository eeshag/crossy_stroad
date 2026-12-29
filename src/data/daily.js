import { dailyErrands } from '../game/grid/errandList.js'
import { todayKey } from '../lib/storage.js'
import { STORIES } from './stories.js'

// Daily challenges: one for each game mode, all three new every day.
//
// Everyone gets the same one all day, and so does every retry: `seeds` fixes
// the streets, the errands and where the cars start. `rules` change how the
// mode plays. Endless and Errand Run read them in game/endless.js and
// game/errands.js, and Take the Bus tells the story in `rules.story`.
//
// Every seed listed here has been finished by a test player. The numbers stand
// for whole maps, so changing how streets are built means choosing new ones.

const ENDLESS = [
  {
    id: 'lights-out',
    name: 'Lights Out',
    twist: 'The town turned off the streetlights to pay for a lane.',
    goal: 'Walk 400 feet in the dark.',
    seeds: [3, 7, 8, 9, 10, 11, 12, 4],
    rules: { dark: true, goal: { kind: 'feet', count: 400 } },
  },
  {
    id: 'truck-month',
    name: 'Truck Month',
    twist: 'Every vehicle is a pickup, and every pickup is the big one.',
    goal: 'Walk 400 feet.',
    seeds: [3, 5, 6, 8, 9, 10, 14, 7],
    rules: { trucks: true, goal: { kind: 'feet', count: 400 } },
  },
  {
    id: 'highway-season',
    name: 'Scenic Route',
    twist: 'There is nothing out here except highways.',
    goal: 'Cross 2 highways.',
    seeds: [1, 5, 8, 10, 11, 12, 13],
    rules: { only: 'highway', goal: { kind: 'highways', count: 2 } },
  },
  {
    id: 'lot-to-lot',
    name: 'Ample Parking',
    twist: 'The town finally has enough parking. It has nothing else.',
    goal: 'Get through 5 parking lots.',
    seeds: [5, 6, 7, 9, 10, 14],
    rules: { only: 'lot', goal: { kind: 'lots', count: 5 } },
  },
  {
    id: 'ask-nicely',
    name: 'Ask Nicely',
    twist: 'Every road has a button. A crossing only counts if you push it first.',
    goal: 'Cross 3 roads with permission.',
    seeds: [3, 19, 26, 23, 17, 5, 13],
    rules: { only: 'button', goal: { kind: 'crossings', count: 3 } },
  },
  {
    id: 'no-loitering',
    name: 'No Loitering',
    twist: 'Standing still is illegal now, and the town is right behind you.',
    goal: 'Walk 500 feet without stopping for long.',
    seeds: [2, 9, 10, 14, 1, 12],
    rules: { hurry: 3.2, goal: { kind: 'feet', count: 500 } },
  },
  {
    id: 'four-minute-drive',
    name: 'Four Minute Drive',
    twist: 'It is a four minute drive. You get 30 seconds on foot.',
    goal: 'Walk 400 feet in time.',
    seeds: [2, 4, 5, 9, 10, 11],
    rules: { time: 30, goal: { kind: 'feet', count: 400 } },
  },
]

const ERRANDS = [
  {
    id: 'lunch-break',
    name: 'Lunch Break',
    twist: 'You get one clock for the whole trip, and errands add no time.',
    goal: 'Finish 2 errands before lunch ends',
    seeds: [1, 14, 18, 19, 21, 30],
    rules: { errands: 2, time: 100 },
  },
  {
    id: 'megamart-bought-it',
    name: 'Under New Management',
    twist: 'MegaMart bought every other store. You can get your haircut there now.',
    goal: 'Finish 2 errands, both at MegaMart',
    seeds: [1, 2, 12, 13, 14, 18, 19],
    rules: { errands: 2, chain: true },
  },
  {
    id: 'game-day',
    name: 'Game Day',
    twist: 'Everyone is driving to the stadium. There is a train. Nobody mentions it.',
    goal: 'Finish 1 errand, two blocks away',
    seeds: [2, 6, 8, 9, 10, 13, 14, 15],
    rules: { errands: 1, reach: 2, traffic: 1.6 },
  },
  {
    id: 'doorbusters',
    name: 'Doorbusters',
    twist: 'It is the biggest sale of the year, so every parking lot is a race.',
    goal: 'Finish 1 errand, two blocks away',
    seeds: [2, 4, 7, 9, 10, 12, 1],
    rules: { errands: 1, reach: 2, lots: 1.7 },
  },
  {
    id: 'press-to-walk',
    name: 'Press to Walk',
    twist: 'Every intersection has a button now. No button, no walk signal.',
    goal: 'Finish 1 errand, two blocks away',
    seeds: [1, 4, 5, 7, 9, 10, 12],
    rules: { errands: 1, reach: 2, buttons: true },
  },
  {
    id: 'other-location',
    name: 'The Other Location',
    twist: 'This store is out of stock. The one across town has it.',
    goal: 'Finish 1 errand, four blocks away',
    seeds: [1, 2, 3, 8, 9, 10, 12],
    rules: { errands: 1, reach: 4 },
  },
]

// Each of these is a story of its own, won by getting there in time.
const BUS = [
  {
    id: 'traffic-court',
    name: 'Traffic Court',
    twist: 'You got a ticket for crossing the road, and court is downtown.',
    goal: 'Be in court by 10:00.',
    seeds: [1, 2, 3, 5, 6, 7],
    rules: { story: STORIES.court },
  },
  {
    id: 'ice-cream',
    name: 'Ice Cream Run',
    twist: 'It is 97 degrees, and you are bringing two gallons of vanilla to a party.',
    goal: 'Get there before it melts.',
    seeds: [1, 2, 3, 4, 5, 9],
    rules: { story: STORIES.iceCream },
  },
  {
    id: 'catch-a-flight',
    name: 'Catch a Flight',
    twist: 'The airport is six miles away. So is every hotel named after it.',
    goal: 'Be on the plane by 5:50.',
    seeds: [2, 3, 5, 6, 9, 11],
    rules: { story: STORIES.flight },
  },
  {
    id: 'free-chair',
    name: 'Free Chair',
    twist: 'You found a perfect armchair. Now it has to go home on the bus.',
    goal: 'Get the chair home before it rains at 2:25.',
    seeds: [1, 2, 3, 6, 8, 9],
    rules: { story: STORIES.chair },
  },
  {
    id: 'field-trip',
    name: 'Field Trip',
    twist: 'You have fourteen kids. The museum is across the street, so you need a bus.',
    goal: 'Get all of them to the 9:50 tour.',
    seeds: [1, 2, 4, 6, 8, 9],
    rules: { story: STORIES.fieldTrip },
  },
  {
    id: 'save-the-14',
    name: 'Save the 14',
    twist: 'The town is voting on cutting your bus. You have to get there to stop it.',
    goal: 'Be at the hearing by 6:40.',
    seeds: [2, 3, 4, 5, 6, 7],
    rules: { story: STORIES.hearing },
  },
  {
    id: 'last-bus',
    name: 'The Last Bus',
    twist: 'You got off work at 10:50 at night. There is one more bus.',
    goal: 'Catch the last bus before it leaves at midnight.',
    seeds: [1, 2, 3, 6, 9, 10],
    rules: { story: STORIES.nightShift },
  },
  {
    id: 'the-rings',
    name: 'You Have the Rings',
    twist: 'The wedding is in a barn 11 miles out. No bus goes there.',
    goal: 'Get there by 4:00.',
    seeds: [2, 3, 4, 5, 6, 7],
    rules: { story: STORIES.wedding },
  },
]

// The lists are different lengths, so the same three rarely meet twice.
export const DAILY_MODES = [
  { mode: 'endless', name: 'Endless Stroad', pool: ENDLESS },
  { mode: 'errands', name: 'Errand Run', pool: ERRANDS },
  { mode: 'bus', name: 'Take the Bus', pool: BUS },
]

/** Picks the day's map, a different one each time a challenge comes around. */
function prepare({ goal, seeds, ...challenge }, day, every) {
  const seed = `${challenge.id} ${seeds[Math.floor(day / every) % seeds.length]}`
  if (!challenge.rules.errands) return { ...challenge, seed, goal }
  const list = dailyErrands(seed, challenge.rules).map(({ item }) => item.toLowerCase())
  return { ...challenge, seed, goal: `${goal}: ${list.join(', then ')}.` }
}

/** Today's three, as [{ mode, modeName, date, id, name, twist, goal, rules, seed }]. */
export function getDailies(now = new Date()) {
  // Counts calendar days where the player is, so it changes at their midnight.
  const day = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5)
  return DAILY_MODES.map(({ mode, name, pool }) => ({ ...prepare(pool[day % pool.length], day, pool.length), mode, modeName: name, date: todayKey(now) }))
}

/** What a challenge counts, for the box at the top of the screen. */
export const GOAL_NAMES = {
  feet: 'Feet',
  highways: 'Highways',
  lots: 'Parking lots',
  crossings: 'Crossings',
  errands: 'Errands',
}

/** Which of today's challenges are finished, as { mode: true }. */
export const finishedToday = (state, now) => state.daily[todayKey(now)] ?? {}
