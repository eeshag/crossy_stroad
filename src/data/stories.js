import { diceFor } from '../lib/dice.js'
import { clockText, nextIn } from './trip.js'

// The bus trips behind the daily challenges. Each one is its own story, told
// with the same kind of pages as trip.js, and won by reaching "arrive" before
// the deadline.
//
// A choice can also push the deadline back ({ extends: minutes }), and a page
// with `stops` lists in `leave` where getting off at each one takes you.

const pm = (hours, minutes) => (hours + 12) * 60 + minutes
const am = (hours, minutes) => hours * 60 + minutes

const court = {
  place: 'Court',
  start: { clock: am(8, 40), cash: 5 },
  deadline: am(10, 0),
  sign: 'COURT',
  pages: {
    start: ({ clock, asked }) => ({
      title: 'Traffic court',
      text: 'You got a ticket for crossing the road. The nearest crosswalk was a mile away, which the officer said is not his department. Court is downtown at 10:00.',
      scene: { look: 'strip', act: 'wait' },
      choices: [
        { label: `Take the ${clockText(nextIn(am(8, 55), 20, clock))} on the 3`, cost: 2, go: 'parade', minutes: { wait: nextIn(am(8, 55), 20, clock) - clock, ride: 15 } },
        { label: 'Walk to the free court shuttle', walk: 'hub', goal: 'the park and ride', go: 'shuttle' },
        !asked.includes('online') && { label: 'Pay the ticket online', note: '6 min', go: 'online', minutes: { wait: 6 }, asks: 'online' },
      ],
    }),
    online: () => ({
      title: 'Page 1 of 1',
      text: 'The website asks for your license plate. You were walking. You type "none," and it says None is already registered to somebody in Ohio.',
      scene: { look: 'strip', act: 'wait' },
      choices: [{ label: 'Go to court', go: 'start' }],
    }),
    parade: () => ({
      title: 'Detour',
      text: 'The 3 stops eight blocks short. Main Street is closed for a parade. It is for a parking garage, which turns 40 today.',
      scene: { look: 'strip', act: 'parked' },
      choices: [
        { label: 'Get off and walk', walk: 'downtown', goal: 'the courthouse', go: 'security' },
        { label: 'Stay on and go around', note: '25 min', go: 'security', minutes: { ride: 25 } },
      ],
    }),
    shuttle: () => ({
      title: 'Proof of parking',
      text: 'The shuttle is free if you show a parking ticket. You have a ticket, but it is the other kind.',
      scene: { look: 'lot', act: 'parked' },
      choices: [
        { label: 'Show the driver your ticket', note: 'He laughs for 4 min, then waves you on', go: 'garage', minutes: { wait: 4, ride: 12 } },
        { label: 'Buy an hour of parking for no car', cost: 3, go: 'garage', minutes: { wait: 2, ride: 12 }, asks: 'receipt' },
      ],
    }),
    garage: ({ asked }) => ({
      title: 'Level 6',
      text: 'The shuttle lets you off on top of the garage. The elevator is out. The ramp down is for cars, and the stairs are being used to store cones.',
      scene: { look: 'lot', act: 'leave' },
      choices: [
        { label: 'Walk down the car ramp', walk: 'garage', goal: 'the street', go: 'security' },
        { label: 'Move all the cones', note: '14 min', go: 'security', minutes: { walk: 14 } },
        !asked.includes('receipt') && { label: 'Pick up a parking receipt off the floor', note: '1 min', go: 'garage', minutes: { wait: 1 }, asks: 'receipt' },
      ],
    }),
    security: ({ asked }) => ({
      title: 'Two lines',
      text: 'The line for security goes out the door. The other line is empty. It is for people with a parking receipt.',
      scene: { look: 'office', sign: 'COURT', act: 'wait' },
      choices: [
        asked.includes('receipt') && { label: 'Hold up your receipt', note: '1 min', go: 'judge', minutes: { wait: 1 } },
        { label: 'Stand in the long line', note: '24 min', go: 'judge', minutes: { wait: 24 } },
        { label: 'Try the back door', walk: 'lot', goal: 'the back door', go: 'judge' },
      ],
    }),
    judge: () => ({
      title: 'All rise',
      text: 'The judge wants to know how you plead, and also where you parked.',
      scene: { look: 'office', sign: 'COURT', act: 'wait' },
      choices: [
        { label: '"Not guilty"', go: 'arrive' },
        { label: '"I walked here"', note: '5 min of silence', go: 'arrive', minutes: { wait: 5 } },
      ],
    }),
  },
  win: {
    title: 'Case dismissed',
    text: 'The officer never shows up. He is outside, looking for parking. The judge drops the ticket and tells you to drive home safely.',
    lesson: 'People cross where they need to. When the crosswalks are a mile apart, the fix is more crosswalks, not more tickets.',
  },
  missed: { title: 'Failure to appear', text: 'Your name was called and nobody answered. The fine doubles. So does the one for how you got here.' },
}

const iceCream = {
  place: 'Melts at',
  start: { clock: pm(4, 0), cash: 6 },
  deadline: pm(4, 45),
  sign: 'PARTY',
  pages: {
    start: ({ asked }) => ({
      title: 'Two gallons of vanilla',
      text: 'Your niece turns six today, and you are bringing the ice cream. It is 97 degrees out. The clock starts when you leave the freezer aisle.',
      scene: { look: 'lot', act: 'wait' },
      choices: [
        !asked.includes('ice') && { label: 'Buy a bag of ice too', note: '15 more min', cost: 3, go: 'start', minutes: { wait: 3 }, extends: 15, asks: 'ice' },
        { label: 'Cross the parking lot to the stop', walk: 'lot', goal: 'the bus stop', go: 'stop' },
        { label: 'Wait inside, where it is cool', note: '10 min', go: 'app', minutes: { wait: 10 }, extends: 8 },
      ],
    }),
    app: () => ({
      title: 'Two minutes away',
      text: 'The app says the bus is two minutes away. It has been two minutes away for ten minutes. A guard asks if you are done shopping.',
      scene: { look: 'lot', act: 'wait' },
      choices: [{ label: 'Run for the stop', walk: 'lot', goal: 'the bus stop', go: 'stop' }],
    }),
    stop: ({ asked }) => ({
      title: 'The shade',
      text: 'There are no trees and no roof. Four people are standing in a perfect line, in the shadow of the pole.',
      scene: { look: 'strip', act: 'wait' },
      choices: [
        { label: 'Take the 6, which is here now', cost: 2, go: 'oven', minutes: { wait: 1, ride: 8 } },
        { label: 'Wait for the one with air conditioning', note: '12 min', cost: 2, go: 'wall', minutes: { wait: 12, ride: 16 }, extends: 10 },
        !asked.includes('shade') && { label: 'Get in line for the shade', note: '4 min', go: 'stop', minutes: { wait: 4 }, extends: 2, asks: 'shade' },
      ],
    }),
    oven: () => ({
      title: 'The heater is on',
      text: 'It has been on since March. The driver says it is stuck, and so are the windows. All except one.',
      scene: { look: 'strip', act: 'ride' },
      choices: [
        { label: 'Hold the ice cream out the window', note: 'Drivers honk', go: 'wall', minutes: { ride: 12 }, extends: 6 },
        { label: 'Hug it', go: 'wall', minutes: { ride: 12 } },
        { label: 'Get off and cut across the ramps', walk: 'ramps', goal: 'the neighborhood', go: 'wall' },
      ],
    }),
    wall: () => ({
      title: 'Forty feet away',
      text: 'You can hear the party. It is right behind this wall, which keeps out the noise from the road. Her front door is around the other side, past five cul-de-sacs.',
      scene: { look: 'home', act: 'leave' },
      choices: [
        { label: 'Go around by the streets', walk: 'culdesac', goal: 'the party', go: 'arrive' },
        { label: 'Shout until somebody hears you', note: '7 min', go: 'ladder', minutes: { wait: 7 } },
      ],
    }),
    ladder: () => ({
      title: 'Uncle Rob has a ladder',
      text: 'He passes it over the wall. It is an extremely nice ladder. He would like to tell you about it first.',
      scene: { look: 'home', act: 'wait' },
      choices: [
        { label: 'Hear about the ladder', note: '9 min', go: 'arrive', minutes: { wait: 9 } },
        { label: 'Say you will go around', walk: 'culdesac', goal: 'the party', go: 'arrive' },
      ],
    }),
  },
  win: {
    title: 'Still mostly solid',
    text: 'The middle is frozen and the rest is a drink. The kids say it is the best one ever. Six adults ask where you parked.',
    lesson: 'A tree or a small roof can make a bus stop many degrees cooler. Most stops out here have neither.',
  },
  missed: { title: 'Vanilla soup', text: 'It is in your shoes now. You put a candle in what is left, and it sinks.' },
}

const flight = {
  place: 'Gate closes',
  start: { clock: pm(4, 30), cash: 11 },
  deadline: pm(5, 50),
  sign: 'AIRPORT',
  pages: {
    start: ({ clock, asked }) => ({
      title: 'Six miles to the airport',
      text: 'Your gate closes at 5:50. There was going to be a train to the airport. The plan for it is from 1974, and you can see it at the airport.',
      scene: { look: 'home', act: 'wait' },
      choices: [
        { label: `Take the ${clockText(nextIn(pm(4, 40), 30, clock))} Airport Express`, cost: 9, go: 'express', minutes: { wait: nextIn(pm(4, 40), 30, clock) - clock } },
        { label: `Take the ${clockText(nextIn(pm(4, 35), 15, clock))} on the 22`, cost: 2, go: 'cargo', minutes: { wait: nextIn(pm(4, 35), 15, clock) - clock, ride: 28 } },
        !asked.includes('cousin') && { label: 'Ask your cousin for a ride', note: 'Free', go: 'cousin', minutes: { wait: 4 }, asks: 'cousin' },
      ],
    }),
    cousin: () => ({
      title: 'On his way',
      text: 'He says he is on his way. You can hear his TV. He says five minutes.',
      scene: { look: 'home', act: 'wait' },
      choices: [
        { label: 'Give him five minutes', note: '25 min', go: 'dropoff', minutes: { wait: 25, ride: 26 } },
        { label: 'Take a bus', go: 'start' },
      ],
    }),
    express: () => ({
      title: 'The Airport Express',
      text: 'It stops at every hotel, and every hotel is named after the airport. Get off at the one that is just called Airport.',
      scene: { look: 'highway', act: 'ride' },
      stops: ['Airport Inn', 'Airport Suites', 'Inn at the Airport', 'Airport', 'Airport Parking'],
      perStop: 9,
      leave: ['hotel', 'hotel', 'hotel', 'dropoff', 'economy'],
      choices: [],
    }),
    hotel: ({ left }) => ({
      title: 'Not the airport',
      text: 'This is a hotel. The man at the desk points out the window and says the airport is right there. He is right. You can see your plane.',
      scene: { look: 'strip', act: 'leave' },
      choices: [
        { label: 'Walk toward the plane', note: 'Five ramps', walk: 'ramps', goal: 'the terminal road', go: 'dropoff', minutes: { walk: (3 - left) * 10 } },
        { label: 'Pretend to be a guest and take the van', note: `${20 + (3 - left) * 5} min`, go: 'dropoff', minutes: { wait: 20, ride: (3 - left) * 5 } },
      ],
    }),
    economy: () => ({
      title: 'Lot 47',
      text: 'This is economy parking. It is closer to the next airport than to this one. A tram goes back every 15 minutes.',
      scene: { look: 'lot', act: 'leave' },
      choices: [{ label: 'Take the tram', go: 'dropoff', minutes: { wait: 13, ride: 9 } }],
    }),
    cargo: () => ({
      title: 'The airport for boxes',
      text: 'The 22 does go to the airport. It goes to the back of it, where the packages leave from. The packages have a covered walkway.',
      scene: { look: 'highway', act: 'leave' },
      choices: [
        { label: 'Walk around the outside', walk: 'ramps', goal: 'the terminal road', go: 'dropoff' },
        { label: 'Ride a baggage cart', note: '16 min, sitting on a cello', go: 'dropoff', minutes: { wait: 6, ride: 10 } },
      ],
    }),
    dropoff: () => ({
      title: 'Departures',
      text: 'Between you and the door are three rows of cars, all hugging goodbye.',
      scene: { look: 'office', sign: 'AIRPORT', act: 'leave' },
      choices: [{ label: 'Cross to the door', walk: 'terminal', goal: 'Departures', go: 'bag' }],
    }),
    bag: () => ({
      title: 'Two pounds over',
      text: 'Your bag is two pounds too heavy. The fee is $75. Parking a car here for a week is $60.',
      scene: { look: 'office', sign: 'AIRPORT', act: 'wait' },
      choices: [
        { label: 'Put on four sweaters', note: '3 min', go: 'arrive', minutes: { wait: 3 } },
        { label: 'Ask to see a manager', note: '20 min', go: 'arrive', minutes: { wait: 20 } },
      ],
    }),
  },
  win: {
    title: 'Now boarding',
    text: 'You get on, wearing everything you own. The plane backs up ten feet and stops. The pilot says it will be 40 minutes. There is traffic.',
    lesson: 'A train that goes right into the terminal gets people out of cars. Airports also earn a lot from parking, so it can take a while.',
  },
  missed: { title: 'Gate closed', text: 'The plane leaves without you. It takes a left over your house.' },
}

const chair = {
  place: 'Rain at',
  start: { clock: pm(1, 0), cash: 4 },
  deadline: pm(2, 25),
  sign: 'HOME',
  pages: {
    start: ({ asked }) => ({
      title: 'Free chair',
      text: 'There is a perfect armchair on the curb with a sign that says FREE. You live three miles away. It is going to rain at 2:25.',
      scene: { look: 'home', act: 'wait' },
      choices: [
        { label: 'Carry it to the bus stop', walk: 'first', goal: 'the bus stop', go: 'bench' },
        !asked.includes('truck') && { label: 'Ask the man with the huge truck', note: '5 min', go: 'truck', minutes: { wait: 5 }, asks: 'truck' },
        { label: 'Sit in it and think', note: '10 min', go: 'start', minutes: { wait: 10 } },
      ],
    }),
    truck: () => ({
      title: 'Built to haul',
      text: 'His truck can carry two tons. It has never carried anything. He is worried your chair could scratch the part where things go.',
      scene: { look: 'home', act: 'wait' },
      choices: [{ label: 'Say you understand', go: 'start' }],
    }),
    bench: ({ clock }) => {
      const bus = nextIn(pm(1, 25), 20, clock)
      return {
        title: 'The best stop in town',
        text: 'You put the chair down by the pole. In eleven years, this is the first seat this bus stop has had. A line forms.',
        scene: { look: 'strip', act: 'wait' },
        choices: [
          { label: 'Give everyone a turn until the bus comes', note: clockText(bus), go: 'driver', minutes: { wait: bus - clock } },
          { label: 'Leave the chair here. It is needed', go: 'end:bench' },
          { label: 'Carry it home', note: 'Three miles', walk: 'street', goal: 'the far curb', go: 'cart', minutes: { walk: 30 } },
        ],
      }
    },
    driver: () => ({
      title: 'No furniture',
      text: 'The driver looks at the chair. The chair looks great. He says there is no furniture on the bus.',
      scene: { look: 'strip', act: 'parked' },
      choices: [
        { label: '"It is a bag"', go: 'refused' },
        { label: '"The bus is full of chairs"', note: 'He looks behind him', cost: 2, go: 'aboard', minutes: { wait: 2 } },
        { label: '"It is my grandfather"', go: 'refused' },
      ],
    }),
    refused: ({ clock }) => ({
      title: 'He has heard that one',
      text: 'The doors close. Everyone on the bus waves at the chair.',
      scene: { look: 'strip', act: 'leave' },
      choices: [
        { label: `Try the ${clockText(nextIn(pm(1, 25), 20, clock + 1))}`, go: 'driver', minutes: { wait: nextIn(pm(1, 25), 20, clock + 1) - clock } },
        { label: 'Give up and walk', note: 'Three miles', walk: 'street', goal: 'the far curb', go: 'cart', minutes: { walk: 30 } },
      ],
    }),
    aboard: () => ({
      title: 'Taken',
      text: 'You set it down in the aisle and turn around to pay. When you turn back, a woman with six bags of groceries is asleep in it.',
      scene: { look: 'strip', act: 'ride' },
      choices: [
        { label: 'Let her sleep', note: 'She gets off after your stop', go: 'cart', minutes: { ride: 26 } },
        { label: 'Wake her up nicely', note: 'She has a lot to say', go: 'curb', minutes: { ride: 16 } },
      ],
    }),
    curb: () => ({
      title: 'The wrong side',
      text: 'The bus lets you off across the road from your street, as it does every day. It is just different with a chair.',
      scene: { look: 'highway', act: 'leave' },
      choices: [
        { label: 'Carry it across', walk: 'street', goal: 'the far curb', go: 'cart' },
        { label: 'Walk to the crosswalk', note: '17 min', go: 'cart', minutes: { walk: 17 } },
      ],
    }),
    cart: () => ({
      title: 'Your arms are done',
      text: 'You are by the MegaMart, and your street is behind it. Somebody left a shopping cart here.',
      scene: { look: 'lot', act: 'wait' },
      choices: [
        { label: 'Use the cart', go: 'locked', minutes: { walk: 3 } },
        { label: 'Carry the chair the rest of the way', walk: 'culdesac', goal: 'your house', go: 'arrive' },
      ],
    }),
    locked: () => ({
      title: 'Security feature',
      text: 'The wheels lock at the edge of the parking lot. The cart is not allowed to leave without a car.',
      scene: { look: 'lot', act: 'wait' },
      choices: [
        { label: 'Drag it anyway', note: '15 min, very loud', go: 'arrive', minutes: { walk: 15 } },
        { label: 'Carry the chair', walk: 'culdesac', goal: 'your house', go: 'arrive' },
      ],
    }),
  },
  endings: {
    bench: {
      title: 'Bus stop, now with seat',
      text: 'You leave it there and walk home. By Friday it has a cushion. By Monday the town has removed it, for safety.',
      lesson: 'Many bus stops have no bench at all, and neighbors really do bring their own chairs.',
    },
  },
  win: {
    title: 'Have a seat',
    text: 'The first drop of rain hits the door as you close it. You sit down. It is the only free seat for three miles.',
    lesson: 'You can do a lot without a car if the bus is easy to board and the walk home is short. Neither has to cost much.',
  },
  missed: { title: 'It holds a lot of water', text: 'The rain starts. The chair now weighs as much as a small car, and people treat it with more respect.' },
}

const fieldTrip = {
  place: 'Tour',
  start: { clock: am(9, 0), cash: 0 },
  deadline: am(9, 50),
  sign: 'MUSEUM',
  pages: {
    start: ({ asked }) => ({
      title: 'Fourteen kids',
      text: 'You are taking a class to the museum. It is across the street from the school. The street has eight lanes, so the school ordered a bus.',
      scene: { look: 'strip', act: 'wait' },
      choices: [
        { label: 'Wait for the school bus', note: '9:10', go: 'yellow', minutes: { wait: 10 } },
        { label: 'Take the footbridge', note: 'Down the road', go: 'bridge', minutes: { walk: 9 } },
        { label: 'Hold hands and cross', walk: 'street', goal: 'the museum side', go: 'count' },
        !asked.includes('press') && { label: 'Press the walk button', note: '3 min', go: 'press', minutes: { wait: 3 }, asks: 'press' },
      ],
    }),
    press: () => ({
      title: 'Walk',
      text: 'It says WALK for four seconds. Six kids make it off the curb and have to be called back. Somebody starts crying. It is one of the parents.',
      scene: { look: 'strip', act: 'wait' },
      choices: [{ label: 'Think of something else', go: 'start' }],
    }),
    yellow: () => ({
      title: 'The wheels on the bus',
      text: 'The bus has to turn right. There is a median, so it will go to the next place it can turn around, which is another town.',
      scene: { look: 'highway', act: 'ride' },
      choices: [
        { label: 'Sing the song', note: '28 min, 90 verses', go: 'count', minutes: { ride: 28 } },
        { label: 'Ask to be let off at the footbridge', go: 'bridge', minutes: { ride: 4 } },
      ],
    }),
    bridge: () => ({
      title: 'The footbridge',
      text: 'The road is 90 feet wide. The ramp up to the bridge is 700 feet long, and so is the ramp down. Somebody has to pee.',
      scene: { look: 'highway', act: 'wait' },
      choices: [
        { label: 'Walk the ramps', note: '19 min', go: 'count', minutes: { walk: 19 } },
        { label: 'Race them', note: '11 min', go: 'missing', minutes: { walk: 11 } },
        { label: 'Go under it instead', walk: 'highway', goal: 'the museum side', go: 'count' },
      ],
    }),
    count: () => ({
      title: 'Head count',
      text: 'You count thirteen kids. You are supposed to have fourteen.',
      scene: { look: 'office', sign: 'MUSEUM', act: 'leave' },
      choices: [
        { label: 'Count again', note: '3 min', go: 'found', minutes: { wait: 3 } },
        { label: 'Go back and look', note: '12 min', go: 'found', minutes: { walk: 12 } },
      ],
    }),
    missing: () => ({
      title: 'Marcus',
      text: 'Everybody won except Marcus, who has stopped to watch a digger make the road wider. He is not coming. This is the best day of his life.',
      scene: { look: 'highway', act: 'wait' },
      choices: [
        { label: 'Watch the digger with him', note: '6 min', go: 'door', minutes: { wait: 6 } },
        { label: 'Say the museum has a bigger digger', note: 'It does not', go: 'digger', minutes: { wait: 1 } },
      ],
    }),
    digger: () => ({
      title: 'A promise is a promise',
      text: 'All fourteen kids now want to see the bigger digger. They are chanting. A worker feels bad and lets them each honk his horn.',
      scene: { look: 'highway', act: 'wait' },
      choices: [{ label: 'Let everyone honk', note: '14 min', go: 'door', minutes: { wait: 14 } }],
    }),
    found: () => ({
      title: 'Fourteen',
      text: 'There are fourteen. Marcus was standing behind you, holding your bag. He has been very good.',
      scene: { look: 'office', sign: 'MUSEUM', act: 'wait' },
      choices: [{ label: 'Go to the front door', go: 'door' }],
    }),
    door: () => ({
      title: 'Groups enter by bus',
      text: 'The guard says school groups have to come in through the bus loop, around the back. You explain that you have no bus. He explains the bus loop again.',
      scene: { look: 'office', sign: 'MUSEUM', act: 'wait' },
      choices: [
        { label: 'Walk to the bus loop', walk: 'lot', goal: 'the bus loop', go: 'arrive' },
        { label: 'Line the kids up and make bus noises', note: '12 min', go: 'arrive', minutes: { wait: 12 } },
      ],
    }),
  },
  win: {
    title: 'The tour begins',
    text: 'You made it across the street. The first room is called "How Children Got to School in 1950." It is a pair of shoes.',
    lesson: 'Some schools really do bus kids who live across the road, because the road is not safe to cross. A slower, narrower road would let them walk.',
  },
  missed: { title: 'The tour left', text: 'The next one is in the spring. You can still see the school from here. It looks close.' },
}

const hearing = {
  place: 'Hearing',
  start: { clock: pm(5, 20), cash: 4 },
  deadline: pm(6, 40),
  sign: 'TOWN HALL',
  pages: {
    start: ({ clock, asked }) => ({
      title: 'Save the 14',
      text: 'Tonight the town votes on cutting your bus. Anyone who rides it is welcome to come and speak. The hearing is at 6:40. The 14 stops running at 6:00.',
      scene: { look: 'home', act: 'wait' },
      choices: [
        clock < pm(5, 40) && { label: 'Take the 5:40 on the 14', cost: 2, go: 'counter', minutes: { wait: pm(5, 40) - clock } },
        { label: 'Ride with the councilman next door', note: 'He is voting to cut it', go: 'councilman', minutes: { wait: 5, ride: 14 } },
        !asked.includes('email') && { label: 'Send in your comment by email', note: '7 min', go: 'email', minutes: { wait: 7 }, asks: 'email' },
      ],
    }),
    email: () => ({
      title: 'Re: Re: Your comment',
      text: 'To make it easier to take part, comments must now be handed in on paper, at Town Hall, by car.',
      scene: { look: 'home', act: 'wait' },
      choices: [{ label: 'Go in person', go: 'start' }],
    }),
    counter: () => ({
      title: 'Nobody rides it',
      text: 'The bus is so full that you are standing on somebody\'s lunch. A man from the town is up front, counting riders. He gets to nine and says that is about it.',
      scene: { look: 'strip', act: 'ride' },
      choices: [
        { label: 'Count them for him', note: '61 people, takes an extra 8 min', go: 'moved', minutes: { ride: 26 }, asks: 'count' },
        { label: 'Mind your own business', go: 'moved', minutes: { ride: 18 } },
      ],
    }),
    councilman: () => ({
      title: 'A quick stop',
      text: 'He says the bus is a waste, because he never sees anyone at the stops. Then he pulls over. He has to cut the ribbon on a new turn lane.',
      scene: { look: 'highway', act: 'wait' },
      choices: [
        { label: 'Stay for the cake', note: '28 min', go: 'hall', minutes: { wait: 22, ride: 6 }, asks: 'cake' },
        { label: 'Walk from here', note: 'It is a while', walk: 'ramps', goal: 'Town Hall', go: 'hall', minutes: { walk: 21 } },
        { label: 'Be the first to use the turn lane', walk: 'highway', goal: 'Town Hall', go: 'hall', minutes: { walk: 9 } },
      ],
    }),
    moved: () => ({
      title: 'We have moved',
      text: 'The 14 stops right in front of Town Hall. There is a note on the door. Town Hall is now out by the highway, where there is more parking.',
      scene: { look: 'strip', act: 'leave' },
      choices: [
        { label: 'Walk to the new one', walk: 'downtown', goal: 'the new Town Hall', go: 'hall', minutes: { walk: 6 } },
        { label: 'Slide your comment under the door', note: 'It is a gym now', go: 'end:gym' },
        { label: 'Share a cab with six other riders', cost: 2, go: 'hall', minutes: { wait: 19, ride: 7 } },
      ],
    }),
    hall: ({ asked }) => ({
      title: 'Sign in to speak',
      text: 'You need a speaker card. The form asks for your name, your address, and the make and model.',
      scene: { look: 'office', sign: 'TOWN HALL', act: 'wait' },
      choices: [
        asked.includes('count') && { label: 'Hand over your count of the riders', note: '1 min', go: 'arrive', minutes: { wait: 1 } },
        asked.includes('cake') && { label: 'Let the councilman get you in', note: 'He feels bad about the cake', go: 'arrive', minutes: { wait: 2 } },
        { label: 'Fill in the form', note: '17 min', go: 'arrive', minutes: { wait: 17 } },
        { label: 'Write "bus, 40 foot"', note: '9 min', go: 'arrive', minutes: { wait: 9 } },
      ],
    }),
  },
  endings: {
    gym: {
      title: 'Heard by the gym',
      text: 'A trainer reads your comment out loud to the 6:30 class. They all agree with you. The 14 is cut by a vote of five to nothing.',
      lesson: 'Meetings about the bus are often held at times and places the bus does not go. That makes it easy to think nobody cares.',
    },
  },
  win: {
    title: 'On the record',
    text: 'You get two minutes, and you use them. They vote to study it, so the 14 lives for another six months. The hearing ends at 9:00. There is no bus home.',
    lesson: 'Meetings about the bus are often held at times and places the bus does not go. Showing up still works more often than you would think.',
  },
  missed: { title: 'Public comment is closed', text: 'It took four minutes. Nobody spoke for the bus, so they figured nobody wanted it.' },
}

const nightShift = {
  place: 'Last bus',
  dark: true,
  start: { clock: pm(10, 50), cash: 3 },
  deadline: pm(12, 0),
  sign: 'TRANSIT',
  pages: {
    start: () => ({
      title: 'Off at 10:50',
      text: 'Your shift is over. The last bus home leaves the transit center at midnight. After that, the next one is tomorrow.',
      scene: { look: 'strip', act: 'wait' },
      choices: [
        { label: 'Cut through the woods', note: 'No cars, no lights', walk: 'woods', goal: 'the far side', go: 'train' },
        { label: 'Follow the big road', walk: 'highway', goal: 'the gas station', go: 'gas' },
        { label: 'Get a ride with Denise', note: 'Free', go: 'denise', minutes: { walk: 6 } },
      ],
    }),
    denise: () => ({
      title: 'Click click click',
      text: 'Denise has a car. The car has other plans. She thinks it might be the battery, or the engine, or the car.',
      scene: { look: 'lot', act: 'wait' },
      choices: [
        { label: 'Help push it', note: '16 min', go: 'gate', minutes: { walk: 16, ride: 9 } },
        { label: 'Wait for a tow truck', note: '55 min', go: 'gate', minutes: { wait: 55, ride: 9 } },
        { label: 'Say goodnight and take the big road', walk: 'highway', goal: 'the gas station', go: 'gas' },
      ],
    }),
    train: () => ({
      title: 'A very long train',
      text: 'A freight train is stopped across the path. It is a mile and a half long. A raccoon is waiting too. He looks like he does this a lot.',
      scene: { look: 'highway', act: 'wait' },
      choices: [
        { label: 'Wait with the raccoon', note: '18 min', go: 'gate', minutes: { wait: 18 } },
        { label: 'Follow the raccoon', note: 'He seems sure', go: 'raccoon', minutes: { walk: 5 } },
      ],
    }),
    raccoon: () => ({
      title: 'He was not going to the bus',
      text: 'He was going to the bins behind the gas station. In his defense, you never asked.',
      scene: { look: 'strip', act: 'wait' },
      choices: [{ label: 'Go around to the front', go: 'gas', minutes: { walk: 2 } }],
    }),
    gas: ({ asked }) => ({
      title: 'Open 24 hours',
      text: 'It is the only light for a mile. After 10:00 they only serve the drive-through. There is a car length painted on the ground, and you are not one.',
      scene: { look: 'strip', act: 'wait' },
      choices: [
        !asked.includes('vest') && { label: 'Buy a yellow vest', cost: 3, note: '3 min', go: 'gas', minutes: { wait: 3 }, asks: 'vest' },
        { label: 'Keep walking', walk: 'street', goal: 'the transit center', go: 'gate' },
        !asked.includes('beep') && { label: 'Stand in the painted box and beep', note: '6 min', go: 'beep', minutes: { wait: 6 }, asks: 'beep' },
      ],
    }),
    beep: () => ({
      title: 'Please pull forward',
      text: 'The window opens. You get one hot coffee and one straw. The clerk says to drive safe.',
      scene: { look: 'strip', act: 'wait' },
      choices: [{ label: 'Walk forward, carefully', go: 'gas' }],
    }),
    gate: () => ({
      title: 'Closed for your safety',
      text: 'The door to the transit center was locked at 11:00. The bus is inside, with its lights on. You can see the driver eating a sandwich.',
      scene: { look: 'office', sign: 'TRANSIT', act: 'parked' },
      choices: [
        { label: 'Go in the way the buses do', walk: 'terminal', goal: 'your bus', go: 'bus' },
        { label: 'Find the guard', note: '13 min', go: 'bus', minutes: { wait: 13 } },
      ],
    }),
    bus: ({ asked }) => ({
      title: 'He is pulling out',
      text: 'The sandwich is gone, and the bus is moving. He is looking for traffic, not for people.',
      scene: { look: 'strip', act: 'parked' },
      choices: [
        asked.includes('vest') && { label: 'Wave, in your yellow vest', go: 'arrive' },
        { label: 'Wave your phone at him', note: '7 min, around the block', go: 'arrive', minutes: { walk: 7 } },
      ],
    }),
  },
  win: {
    title: 'The last one on',
    text: 'You are the only passenger. The driver says he would have waited for you. The schedule says he would not. You sleep all the way home, and one stop past it.',
    lesson: 'A lot of people work at night, and a lot of buses do not. Missing the last one can mean walking home or paying for a ride.',
  },
  missed: { title: 'There it goes', text: 'You see it from across the road. It has a sign on the back that says to leave your car at home.' },
}

const wedding = {
  place: 'Wedding',
  start: { clock: pm(2, 0), cash: 6 },
  deadline: pm(4, 0),
  sign: 'BARN',
  pages: {
    start: ({ clock, asked }) => ({
      title: 'You have the rings',
      text: 'Your best friend is getting married at 4:00, in a barn 11 miles from town. They picked it because it had so much parking.',
      scene: { look: 'home', act: 'wait' },
      choices: [
        { label: `Take the ${clockText(nextIn(pm(2, 20), 60, clock))} on the 60`, note: 'To the end of the line', cost: 2, go: 'field', minutes: { wait: nextIn(pm(2, 20), 60, clock) - clock, ride: 34 } },
        { label: 'Run for the party bus', walk: 'first', goal: 'the hotel', go: 'party' },
        !asked.includes('dial') && { label: 'Call Dial-a-Ride', note: '8 min on hold', go: 'dial', minutes: { wait: 8 }, asks: 'dial' },
      ],
    }),
    dial: () => ({
      title: 'Your ride is important to us',
      text: 'You are supposed to book two days ahead, but somebody canceled. The van will come at some point between now and dinner.',
      scene: { look: 'home', act: 'wait' },
      choices: [
        { label: 'Wait outside for the van', note: '55 min', cost: 3, go: 'van', minutes: { wait: 55 } },
        { label: 'Hang up', go: 'start' },
      ],
    }),
    van: () => ({
      title: 'Shared ride',
      text: 'Mrs. Alvarez is on board too. She is going to the dentist, which is the other way. She has already seen the rings and has some thoughts.',
      scene: { look: 'highway', act: 'ride' },
      choices: [
        { label: 'Dentist first', note: '49 min', go: 'gate', minutes: { ride: 49 } },
        { label: 'Invite her to the wedding', note: 'She has a dress in her bag', go: 'gate', minutes: { ride: 31 }, asks: 'guest' },
      ],
    }),
    party: ({ asked }) => ({
      title: 'The party bus',
      text: 'It has poles, soft seats and music, and it takes 40 people right to the door. It is the best bus in the county. It runs once.',
      scene: { look: 'strip', act: 'parked' },
      choices: [
        { label: 'Get on, and stop for photos', note: '75 min', go: 'gate', minutes: { ride: 75 } },
        { label: 'Say you know a shortcut', go: 'shortcut', minutes: { ride: 20 } },
        !asked.includes('regular') && { label: 'Ask if it could run every day', note: '2 min', go: 'regular', minutes: { wait: 2 }, asks: 'regular' },
      ],
    }),
    regular: () => ({
      title: 'Everyone goes quiet',
      text: 'The best man says that would be a city bus, and that nobody would ride it. All 40 people on the bus agree.',
      scene: { look: 'strip', act: 'parked' },
      choices: [{ label: 'Sit down', go: 'party' }],
    }),
    shortcut: () => ({
      title: 'Low bridge',
      text: 'The bridge is 11 feet high and the bus is 12. The groom is standing up through the roof, so today it is 14. You stop in time.',
      scene: { look: 'highway', act: 'parked' },
      choices: [
        { label: 'Back up the whole way', note: '64 min', go: 'gate', minutes: { ride: 64 } },
        { label: 'Get out and walk under it', walk: 'highway', goal: 'the farm road', go: 'field' },
      ],
    }),
    field: ({ asked }) => ({
      title: 'The end of the line',
      text: 'It is a pole in a field. The barn is four miles away. The only other person here is on a tractor.',
      scene: { look: 'highway', act: 'leave' },
      choices: [
        { label: 'Ride on the tractor', note: '36 min, 7 miles an hour', go: 'gate', minutes: { ride: 36 } },
        { label: 'Cut across the interstate ramps', walk: 'ramps', goal: 'the barn road', go: 'gate', minutes: { walk: 14 } },
        !asked.includes('cow') && { label: 'Ask a cow', note: '4 min', go: 'cow', minutes: { wait: 4 }, asks: 'cow' },
      ],
    }),
    cow: () => ({
      title: 'The cow',
      text: 'She does not know either. She also came here because there was plenty of room.',
      scene: { look: 'highway', act: 'wait' },
      choices: [{ label: 'Thank the cow', go: 'field' }],
    }),
    gate: ({ asked }) => ({
      title: 'Valet only',
      text: 'The barn is at the far end of 300 parked cars. The valet will not let you walk in. He can only let in people he has parked.',
      scene: { look: 'office', sign: 'BARN', act: 'wait' },
      choices: [
        { label: 'Ask him to park you', note: 'You get a ticket and space 212', walk: 'garage', goal: 'the barn', go: 'arrive', minutes: { wait: 2 } },
        { label: 'Climb the fence', walk: 'lot', goal: 'the barn', go: 'arrive', minutes: { walk: 5 } },
        asked.includes('guest') && { label: 'Let Mrs. Alvarez talk to him', note: '1 min', go: 'arrive', minutes: { wait: 1 } },
      ],
    }),
  },
  win: {
    title: 'Speak now',
    text: 'You run in as the music starts and hand over the rings. The vows are lovely. They promise to be there for richer, for poorer, and for parking.',
    lesson: 'Outside of town there is often no bus, or one you have to book days ahead. People who cannot drive miss a lot of weddings.',
  },
  missed: { title: 'With this onion ring', text: 'They had to use something from the buffet. It is a nice ceremony, from what you can hear on the phone.' },
}

export const STORIES = { court, iceCream, flight, chair, fieldTrip, hearing, nightShift, wedding }

/** The story for each round in a room, with no repeats until they run out. */
export function raceStory(code, round) {
  const dice = diceFor(code)('stories')
  const order = Object.values(STORIES).map((story) => [dice.random(), story]).sort((a, b) => a[0] - b[0])
  return order[(round - 1) % order.length][1]
}
