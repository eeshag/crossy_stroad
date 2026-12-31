// Take the Bus: one morning, told as choices. Times are minutes after midnight.
//
// A page is { title, text, scene, choices }. A choice can cost money and
// minutes ({ walk, wait, ride }), send you on a walk from tripWalks.js, and
// leads to another page, or to an ending with "end:". The daily challenges tell
// other stories in the same way; see stories.js.

export const START = 7 * 60 + 30
export const INTERVIEW = 9 * 60
const FARE = 2
const EXPRESS_FARE = 3
const SCOOTER = 4
const HIT_MINUTES = 15
// Minutes of the morning for each second you walk.
export const PACE = 2
export const MAX_HITS = 3

// The 12 has a stop every seven minutes. You want the third one.
export const STOPS = ['Mattress Outlet', 'Other Mattress Outlet', 'Office Park Drive', 'Office Park Drive North', 'Bus Garage']
const RIGHT_STOP = 2
const STOP_MINUTES = 7

const TIMETABLE = {
  12: (after) => nextIn(470, 40, after),
  40: (after) => nextIn(465, 15, after),
  '9X': (after) => nextIn(485, 40, after),
}

/** The first bus at or after a time, for one that comes every so often. */
export function nextIn(first, every, after) {
  return first + Math.max(0, Math.ceil((after - first) / every)) * every
}

export function clockText(minutes) {
  const whole = Math.floor(minutes)
  return `${((Math.floor(whole / 60) + 11) % 12) + 1}:${String(whole % 60).padStart(2, '0')}`
}

/** How a trip went, by how many minutes there were to spare. */
export function earlyText(spare) {
  if (!spare) return 'right on time'
  return `${Math.abs(spare)} min ${spare > 0 ? 'early' : 'late'}`
}

const goHome = { label: 'Go back home', go: 'end:home' }

const PAGES = {
  home: ({ cash }) => ({
    title: 'Take the bus',
    text: `You have a job interview at 9:00. The office is four miles away, which is nine minutes by car. You do not have a car. You have $${cash}.`,
    scene: { look: 'home', act: 'wait' },
    choices: [
      { label: 'Walk to the bus stop on Elm', note: 'Bus at 7:50', walk: 'first', go: 'elm' },
      { label: 'Walk to the transit center', note: 'Farther, more buses', walk: 'hub', go: 'hub', minutes: { walk: 8 } },
      { label: 'Ask your neighbor for a ride', note: 'Free', go: 'neighbor', minutes: { ride: 22 } },
      { label: 'Buy a car', note: '$612 a month', go: 'end:car' },
    ],
  }),

  neighbor: () => ({
    title: 'Dale drives',
    text: 'Dale would love to. Dale hits every red light, stops for gas, and lets you out at the transit center, because the office is "a whole other exit."',
    scene: { look: 'strip', act: 'wait' },
    choices: [{ label: 'Thank Dale', go: 'hub' }],
  }),

  elm: ({ clock, asked }) => {
    const bus = TIMETABLE[12](clock)
    const early = bus === 470
    const wait = { label: `Wait for the ${clockText(bus)}`, go: 'board', minutes: { wait: bus - clock + (early ? 11 : 0) } }
    if (early) {
      return {
        title: 'A pole in the grass',
        text: 'This is the bus stop. It has no bench, no roof and no sidewalk. It does have a sign.',
        scene: { look: 'strip', act: 'wait' },
        choices: [
          wait,
          !asked.includes('sign') && { label: 'Read the sign', note: '2 min', go: 'sign', minutes: { wait: 2 }, asks: 'sign' },
          goHome,
        ],
      }
    }
    return {
      title: 'You just missed it',
      text: `The bus pulls away as you get there. It has never been on time before. The next one is at ${clockText(bus)}.`,
      scene: { look: 'strip', act: 'leave' },
      choices: [wait, { label: 'Walk to the transit center instead', walk: 'hub', go: 'hub' }, goHome],
    }
  },

  sign: () => ({
    title: 'The sign',
    text: 'The sign says to call a phone number. The phone number says to check the website. The website says to look at the sign.',
    scene: { look: 'strip', act: 'wait' },
    choices: [{ label: 'Stop reading the sign', go: 'elm' }],
  }),

  board: ({ clock }) => ({
    title: 'The 12',
    text: `The bus comes at ${clockText(clock)}. Your stop is Office Park Drive. Nobody will tell you when to get off, so watch for it and pull the cord.`,
    scene: { look: 'strip', act: 'parked' },
    choices: [{ label: 'Get on', cost: FARE, go: 'ride' }],
  }),

  ride: () => ({
    title: 'Pull the cord',
    text: 'Get off at Office Park Drive.',
    scene: { look: 'strip', act: 'ride' },
    stops: STOPS,
    choices: [],
  }),

  early: ({ left, clock }) => {
    const away = RIGHT_STOP - left
    const next = clock + 40
    return {
      title: 'Too soon',
      text: `This is ${STOPS[left]}. You wanted Office Park Drive, which is ${away === 1 ? 'one stop' : 'two stops'} away. Out here, that is ${away === 1 ? 'a mile' : 'two miles'}.`,
      scene: { look: 'strip', act: 'leave' },
      choices: [
        { label: 'Walk the rest of the way', note: 'No sidewalk', walk: 'highway', go: 'arrive', muddy: true, minutes: { walk: away * 11 } },
        {
          label: 'Wait for the next bus',
          note: clockText(next),
          cost: FARE,
          go: 'lastMile',
          minutes: { wait: 40, ride: away * STOP_MINUTES },
        },
        goHome,
      ],
    }
  },

  trucks: () => ({
    title: 'One stop too far',
    text: 'This is the truck entrance. You can tell, because a truck is honking at you about it.',
    scene: { look: 'highway', act: 'leave' },
    choices: [
      { label: 'Cut through the loading dock', note: 'Muddy', walk: 'lot', go: 'arrive', minutes: { walk: 5 }, muddy: true },
      { label: 'Walk back to the right stop', note: '14 min', go: 'lastMile', minutes: { walk: 14 } },
    ],
  }),

  hub: ({ clock, asked }) => {
    const local = TIMETABLE[40](clock)
    const express = TIMETABLE['9X'](clock)
    return {
      title: 'The transit center',
      text: 'Nine bus bays and one bench. The 40 goes near the office. The 9X is much faster, and goes near a place that is near the office.',
      scene: { look: 'strip', act: 'parked' },
      choices: [
        { label: `Take the ${clockText(local)} on the 40`, cost: FARE, go: 'dwell', minutes: { wait: local - clock, ride: 12 } },
        { label: `Take the ${clockText(express)} on the 9X`, cost: EXPRESS_FARE, go: 'parkAndRide', minutes: { wait: express - clock, ride: 12 } },
        !asked.includes('map') && { label: 'Look at the map', note: '3 min', go: 'map', minutes: { wait: 3 }, asks: 'map' },
        goHome,
      ],
    }
  },

  map: () => ({
    title: 'The map',
    text: 'It says YOU ARE HERE. Someone has scratched off where that is.',
    scene: { look: 'strip', act: 'parked' },
    choices: [{ label: 'Thank the map', go: 'hub' }],
  }),

  dwell: () => ({
    title: 'Running early',
    text: 'Halfway there, the driver pulls over and turns off the engine. The bus is ahead of schedule, which is not allowed. It can leave in eight minutes.',
    scene: { look: 'strip', act: 'parked' },
    choices: [
      { label: 'Wait with everyone else', note: '8 min', go: 'lastMile', minutes: { wait: 8, ride: 8 } },
      { label: 'Get off and walk', note: 'No sidewalk', walk: 'highway', go: 'arrive', muddy: true, minutes: { walk: 14 } },
    ],
  }),

  parkAndRide: ({ asked }) => ({
    title: 'Park and ride',
    text: 'The 9X is quick, clean and full of people who drove to it. It lets everyone off next to their cars, in a lot with 900 spaces and no way to walk out.',
    scene: { look: 'lot', act: 'leave' },
    choices: [
      { label: 'Walk out the car exit', note: '12 min', go: 'lastMile', minutes: { walk: 12 } },
      !asked.includes('lift') && { label: 'Ask someone for a ride', note: 'Free', go: 'lift', minutes: { wait: 6 }, asks: 'lift' },
    ],
  }),

  lift: () => ({
    title: 'Nobody is going that way',
    text: 'There are 900 cars here with 3,600 empty seats. Everyone is very sorry. One man gives you a mint.',
    scene: { look: 'lot', act: 'wait' },
    choices: [{ label: 'Take the mint', go: 'parkAndRide' }],
  }),

  lastMile: ({ asked }) => ({
    title: 'The last mile',
    text: 'The bus did its part. You can see the office from here. Between you and the door are six lanes, a parking lot and a sign that says this area is not for walking.',
    scene: { look: 'office', act: 'leave' },
    choices: [
      { label: 'Run across the highway', note: '0.3 miles', walk: 'highway', go: 'arrive', muddy: true },
      { label: 'Take the official walking route', note: '0.9 miles', walk: 'official', go: 'arrive', minutes: { walk: 8 } },
      { label: 'Rent a scooter', cost: SCOOTER, go: 'scooter', minutes: { ride: 6 } },
      !asked.includes('shuttle') && { label: 'Take the company shuttle', note: 'Free', go: 'shuttle', minutes: { wait: 3 }, asks: 'shuttle' },
      { label: 'Get a ride from an app', cost: 19, go: 'arrive' },
    ],
  }),

  shuttle: () => ({
    title: 'Employees only',
    text: 'The shuttle goes from this stop to the front door, which is all you need. It is only for employees. To become one, you would have to get to the interview.',
    scene: { look: 'office', act: 'parked' },
    choices: [
      { label: 'Wait and ask the next driver', note: '20 min', go: 'secondShuttle', minutes: { wait: 20, ride: 3 } },
      { label: 'Find another way', go: 'lastMile' },
    ],
  }),

  secondShuttle: () => ({
    title: 'The best bus in town',
    text: 'The next driver looks at your shoes and waves you on. The ride takes three minutes and stops at the door. It is not on any map.',
    scene: { look: 'office', act: 'ride' },
    choices: [{ label: 'Walk in the front door', go: 'arrive' }],
  }),

  scooter: () => ({
    title: 'Out of bounds',
    text: 'For six minutes you are the fastest thing on the sidewalk. Then the scooter beeps and stops. The parking lot is outside its service area.',
    scene: { look: 'lot', act: 'wait' },
    choices: [{ label: 'Leave it and walk', walk: 'lot', go: 'arrive' }],
  }),
}

export const ENDINGS = {
  hired: {
    title: 'You got the job',
    text: 'You walk in clean, calm and on time. They love you. The job is fully remote.',
    lesson: 'It worked, because every single part went right. A trip people can count on should also work on a bad day.',
  },
  grit: {
    title: 'Hired for your grit',
    text: 'You are on time, with gravel in your hair. They admire how badly you want this. The job is mostly driving.',
    lesson: 'The bus was not the problem. The walk from the bus was. A sidewalk and one crosswalk would have fixed it.',
  },
  late: {
    title: 'Reliable transportation',
    text: 'You are a little late. They ask if you have reliable transportation. You say you took the bus. They write that down.',
    lesson: 'When a bus comes every 40 minutes, missing it by one minute costs you 40. More buses would help more than faster ones.',
  },
  filled: {
    title: 'Position filled',
    text: 'You are very late. The job went to someone who lives in the building next door. He drove.',
    lesson: 'Jobs moved out to office parks, and the buses mostly did not. The last mile can take longer than all the others put together.',
  },
  car: {
    title: 'Car owner',
    text: 'You get there in nine minutes and get the job. You need it, to pay for the car.',
    lesson: 'This is how car dependency works. Buying a car was the only sensible choice, and that is the problem.',
  },
  garage: {
    title: 'End of the line',
    text: 'You ride all the way to the bus garage. The drivers let you sit in the break room. It has a bench, the first one you have seen all day.',
    lesson: 'Buses with clear signs and announcements are easier to use, and they cost much less than a new lane.',
  },
  home: {
    title: 'Stayed home',
    text: 'You go home. An empty bus passes you on the way. Next month the route is cut, because nobody rides it.',
    lesson: 'Bad service loses riders, and losing riders is used as the reason to cut service. It goes around until there is no bus.',
  },
  ambulance: {
    title: 'Door to door service',
    text: 'That was one car too many. The ambulance comes in six minutes, takes you right to the door, and costs $1,400. It is the only ride here that is never late.',
    lesson: 'Most walks to a bus stop start or end on a road like this one. A bus is only as safe as the walk to it.',
  },
}

/** Did you get there on time? */
export const madeIt = ({ ending }) => ending === 'hired' || ending === 'grit' || ending === 'won'

/** What an ending says, as { title, text, lesson }. */
export function endingFor({ story, ending }) {
  if (ending === 'won') return story.win
  if (ending === 'missed') return { lesson: story.win.lesson, ...story.missed }
  return story?.endings?.[ending] ?? ENDINGS[ending]
}

/**
 * The job interview, or a daily challenge's story from stories.js. In a `race`,
 * nothing ends the trip early: being late or getting hit only costs you time.
 */
export function startTrip(story = null, race = false) {
  return {
    story,
    race,
    page: story ? 'start' : 'home',
    clock: START,
    cash: 7,
    spent: { walk: 0, wait: 0, ride: 0 },
    steps: 0,
    hits: 0,
    muddy: false,
    // Things you have done, for pages that remember them.
    asked: [],
    // How many stops you had passed when you pulled the cord.
    left: null,
    // { id, go, goal } while you are on foot.
    walk: null,
    ending: null,
    // The trip is over at this time, if there is one.
    deadline: story?.deadline ?? null,
    ...story?.start,
  }
}

export function pageFor(trip) {
  const page = (trip.story?.pages ?? PAGES)[trip.page](trip)
  return { ...page, choices: page.choices.filter(Boolean) }
}

export const canPick = (trip, choice) => trip.cash >= (choice.cost ?? 0)

function pass(trip, minutes = {}) {
  const spent = { ...trip.spent }
  let { clock } = trip
  Object.entries(minutes).forEach(([kind, amount]) => {
    spent[kind] += amount
    clock += amount
  })
  return { ...trip, spent, clock }
}

function interviewEnding({ clock, muddy }) {
  if (clock > INTERVIEW + 20) return 'filled'
  if (clock > INTERVIEW) return 'late'
  return muddy ? 'grit' : 'hired'
}

/** Ends a trip with a deadline as soon as the deadline has passed. */
function checkDeadline(trip) {
  const late = !trip.race && trip.deadline !== null && trip.clock > trip.deadline
  // Anything but arriving has already ended it some other way.
  if (!late || (trip.ending && trip.ending !== 'won')) return trip
  return { ...trip, walk: null, ending: 'missed' }
}

function goTo(trip, go) {
  if (go === 'arrive') return { ...trip, walk: null, ending: trip.story ? 'won' : interviewEnding(trip) }
  if (go.startsWith('end:')) return { ...trip, walk: null, ending: go.slice(4) }
  return { ...trip, walk: null, page: go }
}

export function choose(trip, choice) {
  if (!canPick(trip, choice)) return trip
  const next = pass(
    {
      ...trip,
      cash: trip.cash - (choice.cost ?? 0),
      deadline: choice.extends ? trip.deadline + choice.extends : trip.deadline,
      muddy: trip.muddy || Boolean(choice.muddy),
      asked: choice.asks ? [...trip.asked, choice.asks] : trip.asked,
    },
    choice.minutes,
  )
  return checkDeadline(choice.walk ? { ...next, walk: { id: choice.walk, go: choice.go, goal: choice.goal } } : goTo(next, choice.go))
}

export function finishWalk(trip, { elapsed, steps }) {
  const next = pass(trip, { walk: Math.floor(elapsed * PACE) })
  return checkDeadline(goTo({ ...next, steps: trip.steps + steps }, trip.walk.go))
}

/** The deadline passed while you were still walking. */
export function runOutOfTime(trip, { steps }) {
  const next = pass(trip, { walk: Math.floor(trip.deadline + 1 - trip.clock) })
  return { ...next, steps: trip.steps + steps, walk: null, ending: 'missed' }
}

export function getHit(trip, { elapsed, steps }) {
  const next = pass(trip, { walk: Math.floor(elapsed * PACE) + HIT_MINUTES })
  const hits = trip.hits + 1
  const hurt = { ...next, steps: trip.steps + steps, hits, muddy: true }
  return hits >= MAX_HITS && !trip.race ? { ...hurt, walk: null, ending: 'ambulance' } : checkDeadline(hurt)
}

/** Pull the cord after passing this many stops, or pass them all. */
export function leaveBus(trip, passed) {
  const { leave, perStop } = pageFor(trip)
  if (leave) return checkDeadline(goTo(pass({ ...trip, left: passed }, { ride: (passed + 1) * perStop }), leave[Math.min(passed, leave.length - 1)]))
  const next = pass({ ...trip, left: passed }, { ride: Math.min(passed + 1, STOPS.length) * STOP_MINUTES })
  if (passed >= STOPS.length - 1) return goTo(next, 'end:garage')
  if (passed > RIGHT_STOP) return goTo(next, 'trucks')
  return goTo(next, passed === RIGHT_STOP ? 'lastMile' : 'early')
}
