export const NAME_LENGTH = 12

// server/index.js has the same ids: one for each person a room can hold.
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

export const colorHex = (id) => (RACER_COLORS.find((color) => color.id === id) ?? RACER_COLORS[0]).hex
