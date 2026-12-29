export const GAME_OVERS = {
  stroad: {
    title: 'Stranded on the stroad',
    message: 'Your destination was 500 feet away. Unfortunately, so was six lanes of traffic.',
    concept: 'Stroads',
    explanation:
      'A stroad tries to be both a street and a road. Fast cars, wide lanes, and long crossings make a short walk feel impossible.',
  },
  gap: {
    title: 'Pavement ended',
    message: 'Sidewalk discontinued. Good luck.',
    concept: 'Pedestrian infrastructure',
    explanation:
      'When sidewalks stop without warning, people are pushed into grass, ditches, or live traffic. The gap is the design.',
  },
  lanes: {
    title: 'One more lane',
    message: 'Just one more lane bro.',
    concept: 'Induced demand',
    explanation:
      'Wider roads invite more driving. Extra lanes rarely stay empty, and they make every crossing longer and more dangerous.',
  },
  highway: {
    title: 'Highway crossing',
    message: 'The off-ramp was closer than the crosswalk. The crosswalk was a rumor.',
    concept: 'Car dependency',
    explanation:
      'Highways slice neighborhoods apart. If the only way across is a distant interchange, walking stops being a real option.',
  },
  signal: {
    title: 'You had the light',
    message: 'You asked permission, waited your turn, and crossed legally. One driver was in a hurry.',
    concept: 'Beg buttons',
    explanation:
      'Push-to-walk buttons make people on foot request a few seconds of road. Cars get the green by default, and nothing physical stops one that ignores the red.',
  },
  turn: {
    title: 'Right on red',
    message: 'The driver was watching for cars. You are not a car.',
    concept: 'Turning conflicts',
    explanation:
      'Drivers turning right look left for a gap in traffic, away from people walking. Wide, sweeping corners let them do it without slowing down.',
  },
  sidewalk: {
    title: 'On the sidewalk',
    message: 'You were on the sidewalk. So was the driveway.',
    concept: 'Curb cuts',
    explanation:
      'Every parking lot entrance cuts through the sidewalk. Drivers pull across it while watching for a gap in traffic, so the one place set aside for walking is also a car lane.',
  },
  late: {
    title: 'Ran out of time',
    message: 'It would have been a four-minute drive. It is always a four-minute drive.',
    concept: 'Time tax',
    explanation:
      'Long blocks, long lights, and far-apart destinations make ordinary errands take much longer on foot. The distance is a design choice.',
  },
  parking: {
    title: 'Lost in the lot',
    message: 'The store was right there. The parking lot had other plans.',
    concept: 'Parking minimums',
    explanation:
      'Huge lots push buildings far from the street. The walk from sidewalk to door becomes a maze of asphalt and turning cars.',
  },
  intersection: {
    title: 'Unprotected left',
    message: 'The light said walk. The turning lane disagreed.',
    concept: 'Dangerous intersections',
    explanation:
      'Wide junctions with free-flow turns treat people on foot as leftover space between vehicle movements.',
  },
  residential: {
    title: 'No way through',
    message: 'The cul-de-sac was peaceful. The fence behind it was not.',
    concept: 'Street connectivity',
    explanation:
      'Disconnected streets turn a short hop into a long detour out to the arterial, then back in again.',
  },
  behind: {
    title: 'Left behind',
    message: 'The suburb kept sprawling. Standing still was not a strategy.',
    concept: 'Urban sprawl',
    explanation:
      'Low-density layouts stretch every trip. If destinations keep drifting farther apart, waiting on the curb never closes the gap.',
  },
  default: {
    title: 'Squashed by design',
    message: 'One pedestrian. Infinite traffic. Absolutely no sidewalks.',
    concept: 'Car dependency',
    explanation:
      'When a city is built around driving, every everyday errand becomes a contest with speed, distance, and missing infrastructure.',
  },
}

export function pickGameOver(cause) {
  return GAME_OVERS[cause] ?? GAME_OVERS.default
}
