// Local news coverage of your death. The car is never the subject of the sentence.
const ANY = [
  'Pedestrian struck; was not wearing a helmet',
  'Person on foot found in road, police say',
  'Driver "shaken" after pedestrian enters path of vehicle',
  'Traffic delayed 20 minutes by pedestrian incident',
  'Police remind walkers to make eye contact with drivers',
  'Victim was wearing dark colors, also bright yellow ones',
  'No charges filed; sun was reportedly in the sky',
]

const BY_CAUSE = {
  signal: [
    'Pedestrian had walk signal, "but still," officials say',
    'Crosswalk working as intended, city finds',
  ],
  turn: [
    'Driver looked left, turned right, regrets inconvenience',
    'Turning car startled by existence of pedestrian',
  ],
  highway: ['Why was anyone walking there? Residents weigh in'],
  sidewalk: [
    'Pedestrian on sidewalk was "in the way of the driveway"',
    'Sidewalk to be removed after pedestrian found on it',
  ],
  late: [
    'Resident attempts errand without car, is not seen again',
    'Store closes before pedestrian reaches front door',
  ],
  intersection: ['Intersection rated "A" for traffic flow claims pedestrian'],
  parking: ['Shopper injured 400 feet from store, still in same parking lot', 'Driver backs up, says mirrors "mostly decorative"'],
  stroad: ['City to study adding sign near site of ninth crash'],
}

const BY_VEHICLE = {
  pickup: [
    'Pickup driver "did not see" pedestrian, or hood, or road',
    'Truck undamaged in collision; community relieved',
  ],
  bus: ['Pedestrian finally catches bus'],
  truck: ['Package delayed after encounter with pedestrian'],
}

const BEHIND = ['Area resident attempts to stand outside, is left behind', 'Loitering concerns raised after person stops walking']

export function pickHeadline({ cause, vehicle }) {
  const special = [...(BY_CAUSE[cause] ?? []), ...(BY_VEHICLE[vehicle] ?? [])]
  let pool = ANY
  if (!vehicle) pool = BY_CAUSE[cause] ?? BEHIND
  else if (special.length && Math.random() < 0.6) pool = special
  return pool[Math.floor(Math.random() * pool.length)]
}
