export const MAX_RACERS = 8
export const NAME_LENGTH = 12

export const RACER_COLORS = [
  { id: 'yellow', hex: '#F5CB55' },
  { id: 'red', hex: '#E85D5D' },
  { id: 'blue', hex: '#5AA9E6' },
  { id: 'pink', hex: '#F58AC0' },
  { id: 'orange', hex: '#FF8A3D' },
  { id: 'teal', hex: '#2EC4B6' },
  { id: 'purple', hex: '#A855F7' },
  { id: 'white', hex: '#F4F1E9' },
]

// For anyone who does not type a name.
const NAMES = ['Jaywalker', 'Curb Fan', 'Bus Rider', 'On Foot', 'No License', 'Carless', 'Lost', 'Pedestrian']

export const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)]

export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').slice(0, NAME_LENGTH)

export const colorHex = (id) => (RACER_COLORS.find((color) => color.id === id) ?? RACER_COLORS[0]).hex

/** Everyone keeps their color, unless someone earlier in the list has it. */
export function freeColor(racers, me) {
  const mine = racers.find(({ id }) => id === me)
  const taken = new Set(racers.filter(({ id }) => id !== me).map(({ color }) => color))
  const first = racers.filter(({ color }) => color === mine.color).sort((a, b) => (a.id < b.id ? -1 : 1))[0]
  if (first === mine) return mine.color
  return RACER_COLORS.find(({ id }) => !taken.has(id))?.id ?? mine.color
}

/** Furthest first. */
export const byDistance = (a, b) => b.row - a.row
