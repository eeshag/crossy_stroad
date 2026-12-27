export const ACHIEVEMENTS = [
  {
    id: 'just-one-more-lane',
    name: 'Just One More Lane',
    description: 'Cross a 10-lane road.',
    icon: 'lanes',
    goal: 10,
    stat: 'maxLanesCrossed',
  },
  {
    id: 'wheres-the-sidewalk',
    name: "Where's the Sidewalk?",
    description: 'Encounter five sidewalk gaps.',
    icon: 'gap',
    goal: 5,
    stat: 'sidewalkGaps',
  },
  {
    id: 'car-is-king',
    name: 'Car is King',
    description: 'Complete five traffic-heavy sections.',
    icon: 'car',
    goal: 5,
    stat: 'trafficSections',
  },
  {
    id: 'walkable-utopia',
    name: 'Walkable Utopia',
    description: 'Complete a redesigned city challenge.',
    icon: 'utopia',
    goal: 1,
    stat: 'utopiaCompleted',
  },
  {
    id: 'fifteen-minute-city',
    name: '15-Minute City',
    description: 'Reach five destinations.',
    icon: 'pin',
    goal: 5,
    stat: 'destinationsReached',
  },
  {
    id: 'transit-enthusiast',
    name: 'Transit Enthusiast',
    description: 'Complete a transit challenge.',
    icon: 'bus',
    goal: 1,
    stat: 'transitCompleted',
  },
  {
    id: 'parking-lot-survivor',
    name: 'Parking Lot Survivor',
    description: 'Complete the parking lot level.',
    icon: 'parking',
    goal: 1,
    stat: 'parkingCompleted',
  },
]

export function achievementProgress(state, achievement) {
  const value = state.stats[achievement.stat] ?? 0
  return Math.min(achievement.goal, value)
}

export function isAchievementUnlocked(state, achievement) {
  return Boolean(state.achievements[achievement.id]?.unlockedAt) || achievementProgress(state, achievement) >= achievement.goal
}
