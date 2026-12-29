import { CONCEPTS } from './concepts.js'
import { DAILY_MODES } from './daily.js'
import { ENDINGS } from './trip.js'

// `count` reads progress from the saved state. `to` is where you earn it.
// `sign` and `icon` are drawn by components/RoadSign.jsx.
export const ACHIEVEMENTS = [
  {
    id: 'long-way',
    name: 'Half a Mile',
    description: 'Walk 2,640 feet in total. By car, that is one minute.',
    sign: 'warning',
    icon: 'walker',
    goal: 2640,
    unit: 'ft',
    count: ({ stats }) => stats.totalDistance,
    to: '/play',
  },
  {
    id: 'wheres-the-sidewalk',
    name: "Where's the Sidewalk?",
    description: 'Come across 5 places where the sidewalk ends.',
    sign: 'warning',
    icon: 'gap',
    goal: 5,
    count: ({ stats }) => stats.sidewalkGaps,
    to: '/play',
  },
  {
    id: 'car-is-king',
    name: 'Car Is King',
    description: 'Cross 5 roads with four or more lanes.',
    sign: 'warning',
    icon: 'truck',
    goal: 5,
    count: ({ stats }) => stats.trafficSections,
    to: '/play',
  },
  {
    id: 'just-one-more-lane',
    name: 'Just One More Lane',
    description: 'Cross a 10 lane road. The side streets have nothing but.',
    sign: 'warning',
    icon: 'lanes',
    goal: 10,
    unit: 'lanes',
    count: ({ stats }) => stats.maxLanesCrossed,
    to: '/challenges/just-one-more-lane',
  },
  {
    id: 'one-lemon',
    name: 'One Lemon',
    description: 'Finish 3 errands in one run.',
    sign: 'guide',
    icon: 'bag',
    goal: 3,
    count: ({ errands }) => errands.best,
    to: '/play/errands',
  },
  {
    id: 'fifteen-minute-city',
    name: '15 Minute City',
    description: 'Get where you were going 5 times. It took longer than 15 minutes.',
    sign: 'guide',
    icon: 'clock',
    goal: 5,
    count: ({ stats }) => stats.destinationsReached,
    to: '/bus',
  },
  {
    id: 'transit-enthusiast',
    name: 'Transit Enthusiast',
    description: 'Get somewhere by bus.',
    sign: 'service',
    icon: 'bus',
    goal: 1,
    count: ({ stats }) => stats.transitCompleted,
    to: '/bus',
  },
  {
    id: 'every-ending',
    name: 'Every Which Way',
    description: 'Find all 8 endings in Take the Bus.',
    sign: 'service',
    icon: 'fork',
    goal: Object.keys(ENDINGS).length,
    count: ({ trip }) => Object.keys(ENDINGS).filter((id) => trip.endings[id]).length,
    to: '/bus',
  },
  {
    id: 'parking-lot-survivor',
    name: 'Parking Lot Survivor',
    description: 'Get through Parking Lot Purgatory.',
    sign: 'service',
    icon: 'parking',
    goal: 1,
    count: ({ stats }) => stats.parkingCompleted,
    to: '/challenges/parking-lot-purgatory',
  },
  {
    id: 'one-day-only',
    name: 'One Day Only',
    description: 'Finish all 3 daily challenges on the same day.',
    sign: 'rule',
    icon: 'calendar',
    goal: DAILY_MODES.length,
    count: ({ daily }) => Math.max(0, ...Object.values(daily).map((day) => Object.keys(day).length)),
    to: '/challenges',
  },
  {
    id: 'public-comment',
    name: 'Public Comment',
    description: 'Vote on every proposal at the town meeting.',
    sign: 'rule',
    icon: 'speech',
    goal: CONCEPTS.length,
    count: ({ town }) => CONCEPTS.filter(({ id }) => town.votes[id]).length,
    to: '/concepts',
  },
  {
    id: 'walkable-utopia',
    name: 'Walkable Utopia',
    description: 'Walk across a neighborhood that was built for it.',
    sign: 'guide',
    icon: 'tree',
    goal: 1,
    count: ({ stats }) => stats.utopiaCompleted,
    to: '/challenges/walkable-utopia',
  },
]

export function achievementProgress(state, achievement) {
  return Math.min(achievement.goal, achievement.count(state) ?? 0)
}

export function isAchievementUnlocked(state, achievement) {
  return Boolean(state.achievements[achievement.id]?.unlockedAt) || achievementProgress(state, achievement) >= achievement.goal
}
