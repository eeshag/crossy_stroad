import { buildLot } from './purgatory.js'
import { buildSuburb } from './suburb.js'

// Tile legend:
// G grass  S sidewalk  D dirt/gap  R road  C crosswalk  P parking
// H house  M shop/building  T tree  F fence  K parked car  h hedge
// ^ v < > a car that backs out in that direction
// O way out sign
// B bus stop  X start  Y goal  # part of a big building
// L bike lane  Q tram track  Z plaza  W water
// A apartments over a shop, and l lamp, f flowers, m market stall,
// u cafe table, n bench, o fountain, w ducks, p swing, d dog
// Other marks are listed in a scenario's `shops` and `spots`.

export const SCENARIOS = [
  {
    id: 'parking-purgatory',
    start: 'The sidewalk',
    destination: 'The MegaMart',
    straightMiles: 0.1,
    walkMiles: 0.4,
    timeLimit: 80,
    intro: 'Reach the door. Everyone is circling, and nobody checks behind them.',
    concept: 'Rules called parking minimums make stores build more spaces than they need. The front door ends up behind acres of asphalt.',
    parkingLevel: true,
    // The fire lane, where people wait with the engine on.
    laneSpeed: 2.3,
    laneGap: [3.5, 7],
    localSpeed: 2,
    wait: [2, 7],
    late: 'parking',
    lookAhead: 0.24,
    build: buildLot,
  },
  {
    id: 'no-sidewalks',
    start: 'Your house',
    destination: 'The pharmacy',
    straightMiles: 0.2,
    walkMiles: 0.9,
    timeLimit: 100,
    intro: 'Three blocks to go. Only one street in each goes through. The arrow points to where it comes out.',
    concept: 'Cul-de-sacs keep through traffic out by leaving nowhere to go through. The store next door becomes a long walk around.',
    localSpeed: 1.9,
    wait: [1.5, 6],
    late: 'residential',
    lookAhead: 0.24,
    viewHeight: 13.5,
    localHit: 'gap',
    build: buildSuburb,
  },
  {
    id: 'walkable-utopia',
    start: 'Home',
    destination: 'Home',
    intro: 'Visit the five gold markers, then come home. Everyone stops for you. If someone has a speech bubble, walk into them to talk.',
    concept: 'Homes, shops, a park and a tram on the same few streets. Nobody here needs a car to buy a lemon.',
    utopia: true,
    lookAhead: 0.2,
    viewHeight: 12.5,
    // Traffic by row, for everything that is not an ordinary road.
    flows: {
      4: { kinds: ['bike'], speed: 2, gap: [3.5, 8], dir: 1 },
      8: { kinds: ['person'], speed: 0.8, gap: [2.5, 7], dir: -1 },
      12: { kinds: ['person'], speed: 0.75, gap: [2.5, 6], dir: 1 },
      14: { kinds: ['tram'], speed: 4.2, gap: [30, 33], dir: -1 },
      15: { kinds: ['tram'], speed: 4.2, gap: [30, 33], dir: 1 },
      21: { kinds: ['person'], speed: 0.7, gap: [3, 8], dir: 1 },
    },
    shops: { r: 'BREAD', k: 'BOOKS', y: 'HAIR', i: 'MAIL', j: 'FOOD' },
    // Errands are numbers. Everything else is just nice.
    spots: {
      1: { errand: 'Bread', on: 'sidewalk', text: 'Bread: done. The baker knows your name.' },
      2: { errand: 'Library book', on: 'sidewalk', text: 'Library book: done. No parking lot to cross first.' },
      3: { errand: 'Haircut', on: 'sidewalk', text: 'Haircut: done. You look the same under the hat.' },
      4: { errand: 'Stamps', on: 'plaza', text: 'Stamps: done. The post office is on the square, with everything else.' },
      5: { errand: 'One lemon', on: 'sidewalk', text: 'One lemon: done. Nobody died.' },
      a: { on: 'plaza', text: 'You made a wish at the fountain. You wished for more of this.' },
      e: { on: 'plaza', text: 'You ran into a friend at the café. Nobody had to schedule it.' },
      c: { on: 'grass', text: 'You pet a dog. His name is Kevin.' },
      g: { on: 'grass', text: 'You fed the ducks. They want you to know it was not enough.' },
      q: { on: 'grass', text: 'You had one turn on the swing. There is a line of six-year-olds.' },
      z: { on: 'sidewalk', text: 'You sat on a bench. It does not have spikes on it.' },
    },
    tramText: 'You rode the tram. It came before you could look up when it was coming.',
    map: [
      'AAAAAAAAAAAAAAAAAAAAAAAAA',
      'AAArAAAAAkAAAAAAyAAAAAAAA',
      'SSS1SSSSS2SSSSSS3SSSznSSS',
      'SfSSSlSfSSSSSfSlSSSfSSSlS',
      'LLLLCLLLLLLLCLLLLLLLCLLLL',
      'RRRRCRRRRRRRCRRRRRRRCRRRR',
      'RRRRCRRRRRRRCRRRRRRRCRRRR',
      'SSSSSfSSlSSSSSSSlSSfSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSS',
      'ZuZuZtZZbZZZZZxZZtZZ=iZZt',
      'ZZeZZmZZZZ###ZZZZmZZZ4EJZ',
      'ZuZuZZmUNZ#o#ZI#VZZtZZsfZ',
      'ZZZZZZZZZZZaZZZZZZZZZZZZZ',
      'SSSBSSSSSSSSSSSSSSSSSBSSS',
      'QQQQCQQQQQQQCQQQQQQQCQQQQ',
      'QQQQCQQQQQQQCQQQQQQQCQQQQ',
      'SSSSSSSSSSSSSSSSSSSSSSSSS',
      'GTGjGTGGTWWWWGTGGGGpGGTGG',
      'GGS5SGGGGWWwWGGGTGGqGGGGG',
      'TGGGGGdGTGgGGTGGGGGGGTGGT',
      'GGTGGGcGGGGGGGGTGGTGGGGGG',
      'SSSSSSSSSSSSSSSSSSSSSSSSS',
      'SfSSSlSSSfSSSSSfSSSlSSSfS',
      'HTHHTHHTHHTGXGTHHTHHTHHTH',
      'THHTHHTHHTHHHTHHTHHTHHTHH',
    ],
  },
]

export function getScenario(id) {
  return SCENARIOS.find((scenario) => scenario.id === id) ?? SCENARIOS[0]
}
