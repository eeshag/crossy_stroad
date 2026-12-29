// Model streets for the Concepts page: how each place is now, and what it
// becomes if the proposal passes. The first line is the far side of the street.
//
//   .  grass      T  tree        H  house      b  bush      f  fence
//   s  sidewalk   S  shop        M  store      d  dirt      E  "end" sign
//   p  parking    C  parked car  r  road       x  crosswalk B  bus stop
//   @  where the walk starts     *  where it is going
//
// Rows that are road from edge to edge carry traffic.

const ROAD = 'rrrrrrrrrrrrr'
const lanes = (count, row = ROAD) => Array(count).fill(row)

export const STREETS = {
  'car-dependency': {
    goal: 'the store',
    now: {
      map: [
        'SSSSSSMSSSSSS',
        'pppppp*pppppp',
        'CCpCCpCCpCCpC',
        'ppppppppppppp',
        'CpCCpCCpCCpCC',
        ...lanes(4),
        '.............',
        'HTH.HTHTHTHTH',
        'sss@sssssssss',
      ],
    },
    proposed: {
      map: [
        'SSSSSSSSSSSSS',
        'ppppppppppppp',
        'CCpCCpCCpCCpC',
        'ppppppppppppp',
        'CpCCpCCpCCpCC',
        ...lanes(4),
        '.............',
        'HTHTHTHTSMSTH',
        'sss@sssss*sss',
      ],
    },
  },
  'urban-sprawl': {
    goal: "a friend's house",
    now: {
      map: [
        'T..H......H.T',
        '..........*..',
        'T.....T......',
        '..b.......b..',
        ...lanes(2),
        '......T......',
        'H.....H.....H',
        '.............',
        'T..T.....T..T',
        'H....TH.....H',
        '@............',
      ],
    },
    proposed: {
      map: [
        'TTTTTTTTTTTTT',
        'TTTTTTTTTTTTT',
        'T.TTT..TT.TTT',
        '...b.....T...',
        ...lanes(2),
        'TTTTTTTTTTTTT',
        'T.TT.TTT.TT.T',
        '....b........',
        'HHHTHHHHTHHHH',
        'ss@ssss*sssss',
      ],
    },
  },
  stroads: {
    goal: 'the pharmacy',
    now: {
      speed: 3.4,
      gap: [4.5, 9],
      map: [
        'SSSSSSSSSMSSS',
        'pppCppppp*ppp',
        'CCpCCpCCpCCpC',
        ...lanes(6),
        'ppCppCppCppCp',
        'SSSSSSSpSSSSS',
        'sss@sssssssss',
      ],
    },
    proposed: {
      speed: 1.5,
      map: [
        'SSSSSSSSSMSSS',
        'sssssssss*sss',
        'TsTsTsTsTsTsT',
        ...lanes(2, 'rrrrrrrrrxrrr'),
        'TsTsTsTsTsTsT',
        'sssssssssssss',
        'SSSSSSSsSSSSS',
        'sss@sssssssss',
      ],
    },
  },
  'parking-minimums': {
    goal: 'the front door',
    now: {
      map: [
        'SSSSSSMSSSSSS',
        'pppppp*pppppp',
        'CpCCpCpCCpCCp',
        'ppppppppppppp',
        'CCpCppCpCCpCp',
        'ppppppppppppp',
        'pCpppCppCpppC',
        'ppppppppppppp',
        'sssssssssssss',
        ...lanes(2),
        'sss@sssssssss',
      ],
    },
    proposed: {
      map: [
        'HTHTHTHTHTHTH',
        'T.T.T.T.T.T.T',
        'ppppppppppppp',
        'CCpCCpCCpCCpC',
        'SSSSSSMSSSSSS',
        'ssTsss*sssTss',
        ...lanes(2, 'rrrrrrxrrrrrr'),
        'sss@sssssssss',
      ],
    },
  },
  'induced-demand': {
    goal: 'the other side',
    now: {
      speed: 1.1,
      gap: [1.7, 3],
      map: ['HTHTHTHTHTHTH', 'ssssss*ssssss', ...lanes(4), 'ssssss@ssssss', 'HTHTHTHTHTHTH'],
    },
    proposed: {
      speed: 1.1,
      gap: [1.7, 3],
      map: ['ssssss*ssssss', ...lanes(10), 'ssssss@ssssss'],
    },
  },
  'transit-frequency': {
    goal: null,
    now: {
      speed: 2.6,
      busGap: 46,
      map: ['THTHTHTHTHTHT', 'sssssssssssss', ...lanes(2), 'sssss@Bssssss', 'HTHTHTHTHTHTH', '.T..T...T..T.'],
    },
    proposed: {
      speed: 2.6,
      busGap: 7,
      map: ['THTHTHTHTHTHT', 'sssssssssssss', ...lanes(2), 'sssss@Bssssss', 'HTHTHTHTHTHTH', '.T..T...T..T.'],
    },
  },
  'pedestrian-infrastructure': {
    goal: 'the store',
    now: {
      speed: 3.2,
      gap: [4, 8],
      map: ['THTHTHTHTSMST', 'sssE.....b*..', ...lanes(4), 'TsssE..Tb..T.', 'd@dT..H..T..H', '..T.....b....'],
    },
    proposed: {
      speed: 2,
      map: [
        'THTHTHTHTSMST',
        'ssssssssss*ss',
        ...lanes(2, 'rrrrrrrrrrxrr'),
        'TsTsTsTsTssTs',
        ...lanes(2, 'rrrrrrrrrrxrr'),
        'sssssssssssss',
        's@sTsTHTsTsTH',
        '..T.....b....',
      ],
    },
  },
  walkability: {
    goal: 'the bakery',
    now: {
      speed: 3.6,
      map: [
        'SSSSSSMSSSSSS',
        'dddddd*dddddd',
        ...lanes(4),
        'ddddddddddddd',
        'fffffffffff.f',
        'HdHdHdHdHdH.H',
        'ddd@ddddddddd',
      ],
    },
    proposed: {
      speed: 1.3,
      map: [
        'SSSSSSMSSSSSS',
        'TssTss*ssTssT',
        ...lanes(2, 'rrrrrrxrrrrrr'),
        'TsTssTsTssTsT',
        'sssssssssssss',
        'HTHTsHTHTHTHT',
        'sss@sssssssss',
      ],
    },
  },
  'mixed-use': {
    goal: 'a coffee',
    now: {
      map: [
        'SSSSSSSSSMSSS',
        'ppppppppp*ppp',
        'CCpCCpCCpCCpC',
        ...lanes(4),
        'fffffffffff.f',
        'HTHTHTHTHTH.H',
        '@ssssssssssss',
      ],
    },
    proposed: {
      map: [
        'HTSSTHTHTSSTH',
        'sssssssssssss',
        ...lanes(2),
        'sssssssssssss',
        'HTSMSTHTSSTHT',
        '@ss*sssssssss',
      ],
    },
  },
  'street-connectivity': {
    goal: 'the store you can see from your window',
    now: {
      map: [
        'HTHSMSHTHTHTH',
        'ssss*ssssssss',
        'fffffffffff.f',
        'HTHTHTHTHTf.f',
        'sss@sssssssss',
        ...lanes(2),
        'HTHTHTHTHTHTH',
      ],
    },
    proposed: {
      map: [
        'HTHSMSHTHTHTH',
        'ssss*ssssssss',
        'ffffsffffff.f',
        'HTHTsTHTHTf.f',
        'sss@sssssssss',
        ...lanes(2),
        'HTHTHTHTHTHTH',
      ],
    },
  },
}
