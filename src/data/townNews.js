import { CONCEPTS } from './concepts.js'

// What the paper says about each vote on the Concepts page.
const HEADLINES = {
  'car-dependency': {
    approved: 'Grocery store opens near people who eat',
    denied: 'Milk to remain a car trip',
  },
  'urban-sprawl': {
    approved: 'Neighbors now close enough to be neighbors',
    denied: 'Woods to be replaced by street named after woods',
  },
  stroads: {
    approved: 'Cars asked to slow down, survive',
    denied: 'Six lanes found to be just right for a pharmacy',
  },
  'parking-minimums': {
    approved: 'Shopper finds front door on first try',
    denied: 'Parking lot celebrates tenth year without being full',
  },
  'induced-demand': {
    approved: 'New lanes open, fill up before ribbon is cut',
    denied: 'Highway stays same size; commuters somehow go on',
  },
  'transit-frequency': {
    approved: 'Bus arrives. Then, another bus',
    denied: 'Next bus expected Thursday',
  },
  'pedestrian-infrastructure': {
    approved: 'Sidewalk goes somewhere',
    denied: 'Sidewalk to keep ending where it ends',
  },
  walkability: {
    approved: 'Trees installed; shade reported',
    denied: 'Tree plan cut down',
  },
  'mixed-use': {
    approved: 'Cafe opens near homes; homes survive',
    denied: 'Residents saved from nearby coffee',
  },
  'street-connectivity': {
    approved: 'Hole in fence named best road project in years',
    denied: 'Fence wins again',
  },
}

// Adding lanes is the one proposal that makes walking worse.
const helpsWalkers = (id, vote) => (vote === 'approved') !== (id === 'induced-demand')

// With this many, the paper calls the town walkable.
const WALKABLE = 4

/** The front page for a finished meeting, by how many votes helped walkers. */
function leadFor(good, approved) {
  const count = `The council approved ${approved} of ${CONCEPTS.length} proposals at a public hearing on Tuesday.`
  if (good === CONCEPTS.length) {
    return {
      title: 'Town accidentally becomes nice place to live',
      body: [count, 'Residents were seen walking to things, on purpose. Police were called, but only to ask where everyone was going.'],
    }
  }
  if (good >= 7) {
    return {
      title: 'Residents spotted outside, without cars',
      body: [count, 'Most of the town can now be reached on foot. The rest is being looked at from a safe distance.'],
    }
  }
  if (good >= WALKABLE) {
    return {
      title: 'Town now walkable, until about halfway',
      body: [count, 'Walkers are advised to enjoy the first part of the trip.'],
    }
  }
  if (good >= 1) {
    return {
      title: 'Council protects town from walking',
      body: [count, 'Members thanked the public for coming, and asked who had parked them in.'],
    }
  }
  return {
    title: 'Council picks more lanes, nothing else',
    body: [count, 'The one approved project adds lanes. Members then sat in traffic for two hours on the way home.'],
  }
}

/** What the paper can report so far. Votes are kept in the order they were cast. */
export function townNews(votes) {
  const cast = Object.keys(votes).filter((id) => HEADLINES[id])
  const done = cast.length === CONCEPTS.length
  const good = cast.filter((id) => helpsWalkers(id, votes[id])).length
  const approved = cast.filter((id) => votes[id] === 'approved').length
  const last = cast.at(-1)
  return {
    done,
    walkable: done && good >= WALKABLE,
    approved,
    decided: cast.length,
    total: CONCEPTS.length,
    lead: done ? leadFor(good, approved) : null,
    latest: last ? HEADLINES[last][votes[last]] : null,
    stories: CONCEPTS.filter(({ id }) => votes[id]).map(({ id, title }) => ({
      id,
      concept: title,
      vote: votes[id],
      title: HEADLINES[id][votes[id]],
    })),
  }
}
