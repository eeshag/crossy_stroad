import { getScenario } from './scenarios.js'

/** Walks that are open every day. Daily challenges are in daily.js. */
export const CHALLENGES = [
  {
    id: 'just-one-more-lane',
    name: 'Just One More Lane',
    objective: 'Ten-lane highways, one after another, with one sidewalk in between.',
    note: 'Never ends',
    mode: 'lanes',
  },
  {
    id: 'parking-lot-purgatory',
    name: 'Parking Lot Purgatory',
    objective: 'Get to the store past everyone who wants a closer space.',
    mode: 'somewhere',
    scenarioId: 'parking-purgatory',
  },
  {
    id: 'no-sidewalks',
    name: 'No Sidewalks',
    objective: 'Find the one street that is not a cul-de-sac.',
    mode: 'somewhere',
    scenarioId: 'no-sidewalks',
  },
  {
    id: 'walkable-utopia',
    name: 'Walkable Utopia',
    objective: 'Run five errands in a town that was built for it.',
    note: 'No rush',
    mode: 'somewhere',
    scenarioId: 'walkable-utopia',
  },
].map((challenge) => ({ ...challenge, note: challenge.note ?? `${getScenario(challenge.scenarioId).timeLimit} seconds` }))

export function getChallenge(id) {
  return CHALLENGES.find((challenge) => challenge.id === id)
}
