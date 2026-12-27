import { todayKey } from '../lib/storage.js'
import { getScenario } from './scenarios.js'

export const CHALLENGES = [
  {
    id: 'get-to-school',
    name: 'Get to School',
    objective: 'Reach school without using a car.',
    difficulty: 'Medium',
    timeLimit: 90,
    mode: 'somewhere',
    scenarioId: 'school-bell',
  },
  {
    id: 'parking-lot-purgatory',
    name: 'Parking Lot Purgatory',
    objective: 'Navigate a massive shopping center parking lot.',
    difficulty: 'Medium',
    timeLimit: 80,
    mode: 'somewhere',
    scenarioId: 'parking-purgatory',
  },
  {
    id: 'no-sidewalks',
    name: 'No Sidewalks',
    objective: 'Navigate a neighborhood with missing pedestrian infrastructure.',
    difficulty: 'Hard',
    timeLimit: 85,
    mode: 'somewhere',
    scenarioId: 'no-sidewalks',
  },
  {
    id: 'the-last-bus',
    name: 'The Last Bus',
    objective: 'Reach a destination using public transportation.',
    difficulty: 'Hard',
    timeLimit: 100,
    mode: 'somewhere',
    scenarioId: 'last-bus',
  },
  {
    id: 'just-one-more-lane',
    name: 'Just One More Lane',
    objective: 'Cross an increasingly wide stroad.',
    difficulty: 'Hard',
    timeLimit: 75,
    mode: 'lanes',
    scenarioId: null,
  },
  {
    id: 'walkable-utopia',
    name: 'Walkable Utopia',
    objective: 'Complete a redesigned city challenge.',
    difficulty: 'Easy',
    timeLimit: 70,
    mode: 'somewhere',
    scenarioId: 'walkable-utopia',
    special: true,
  },
]

export function getChallenge(id) {
  return CHALLENGES.find((challenge) => challenge.id === id) ?? CHALLENGES[0]
}

export function getDailyChallenge(date = new Date()) {
  const rotating = CHALLENGES.filter((challenge) => !challenge.special)
  const key = todayKey(date)
  const seed = key.split('-').reduce((sum, part) => sum + Number(part), 0)
  return rotating[seed % rotating.length]
}

export function challengeScenario(challenge) {
  if (!challenge.scenarioId) return null
  const scenario = getScenario(challenge.scenarioId)
  return { ...scenario, timeLimit: challenge.timeLimit }
}
