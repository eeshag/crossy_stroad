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

/** Errands in a race; the server has the same number. */
export const RACE_ERRANDS = 5

/** What a room can race at. The ids are the server's too. */
export const RACES = {
  endless: { name: 'Endless Stroad', text: 'Same street, same cars. Whoever gets furthest wins.' },
  errands: { name: 'Errand Run', text: `Same city, same ${RACE_ERRANDS} errands. First to finish wins. If you get hit, you go back to your last store.` },
  bus: { name: 'Take the Bus', text: 'Same trip, your own choices. The clock only moves when you do. Most time to spare wins.' },
}
