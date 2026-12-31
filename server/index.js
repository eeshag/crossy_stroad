import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'

// Passes messages between people racing in the same room. Rooms live in memory
// and vanish when the last person leaves. Nothing is saved, and nobody is told
// anything about anyone else except their name, color, wins and position.

const PORT = process.env.PORT ?? 8787
const SITES = ['https://crossy-stroad.vercel.app', ...(process.env.EXTRA_SITES?.split(',') ?? [])]
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/
const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{6}$/
// The same ids as src/data/racers.js.
const COLORS = ['yellow', 'red', 'blue', 'pink', 'orange', 'teal', 'purple', 'white']
const ROOM_SIZE = COLORS.length
const NAME_LENGTH = 12
const MAX_PEOPLE = 600
// Hopping as fast as the game allows is 8 a second.
const MESSAGES_PER_SECOND = 40
const JOIN_WITHIN = 10000
const CHECK_EVERY = 15000

const rooms = new Map()

const whole = (value, max) => Number.isInteger(value) && value >= 0 && value <= max
const cleanName = (name) =>
  String(name ?? '')
    .replace(/[\p{C}\s]+/gu, ' ')
    .trim()
    .slice(0, NAME_LENGTH) || 'Someone'

// What racers may tell each other. Only these fields are passed on.
const RELAYED = {
  hop: ({ round, row, col }) => whole(row, 1e5) && whole(col, 10) && { round, row, col },
  press: ({ round, row, at }) => whole(row, 1e5) && Number.isFinite(at) && { round, row, at },
  out: ({ round, row, best, x, y, how }) =>
    whole(row, 1e5) && whole(best, 1e5) && Number.isFinite(x) && Number.isFinite(y) && { round, row, best, x, y, how: how === 'hit' || how === 'fall' ? how : null },
}

function send(person, message) {
  if (person.socket.readyState === 1) person.socket.send(JSON.stringify(message))
}

function tellAll(room, message, except = null) {
  room.people.forEach((person) => person !== except && send(person, message))
}

function tellRoster(room) {
  tellAll(room, { type: 'racers', racers: [...room.people].map(({ id, name, color, wins, racing }) => ({ id, name, color, wins, racing })) })
}

/** Once nobody is still walking, whoever got furthest wins. */
function finish(room) {
  const people = [...room.people]
  if (!room.best || people.some(({ racing }) => racing)) return
  const furthest = Math.max(...room.best.values())
  people.forEach((person) => {
    if (room.best.get(person.id) === furthest) person.wins += 1
  })
  room.best = null
}

/**
 * Render holds back the end of a connection for up to 20 seconds, so anything
 * that matters is said in a message, and the person is out of the room now.
 */
function dismiss(person, reason) {
  send(person, { type: 'no', reason })
  leave(person)
  person.gone = true
  person.socket.close()
  setTimeout(() => person.socket.terminate(), 1000)
}

function join(person, { code, name, color }) {
  if (typeof code !== 'string' || !CODE.test(code)) return dismiss(person, 'bad room')
  const room = rooms.get(code) ?? { code, people: new Set(), round: 0, best: null }
  if (room.people.size >= ROOM_SIZE) return dismiss(person, 'full')
  rooms.set(code, room)
  person.room = room
  person.name = cleanName(name)
  person.color = freeColor(room, color)
  room.people.add(person)
  send(person, { type: 'you', id: person.id })
  tellRoster(room)
}

function freeColor(room, wanted) {
  const taken = new Set([...room.people].map(({ color }) => color))
  return COLORS.includes(wanted) && !taken.has(wanted) ? wanted : COLORS.find((color) => !taken.has(color))
}

function leave(person) {
  const { room } = person
  if (!room) return
  person.room = null
  room.people.delete(person)
  if (!room.people.size) rooms.delete(room.code)
  finish(room)
  tellRoster(room)
}

function start(room) {
  if (room.people.size < 2 || room.best) return
  room.round += 1
  room.best = new Map()
  room.people.forEach((person) => {
    person.racing = true
  })
  tellAll(room, { type: 'start', round: room.round, seed: randomBytes(6).toString('hex'), ids: [...room.people].map(({ id }) => id) })
  tellRoster(room)
}

function receive(person, message) {
  const { room } = person
  if (!room) {
    if (message.type === 'join') join(person, message)
    return
  }
  if (message.type === 'bye') dismiss(person, 'bye')
  else if (message.type === 'start') start(room)
  else if (message.type === 'dress') {
    if (message.name !== undefined) person.name = cleanName(message.name)
    if (COLORS.includes(message.color) && ![...room.people].some(({ color }) => color === message.color)) person.color = message.color
    tellRoster(room)
  } else if (Object.hasOwn(RELAYED, message.type)) {
    if (!person.racing || message.round !== room.round) return
    const data = RELAYED[message.type](message)
    if (!data) return
    tellAll(room, { type: message.type, from: person.id, ...data }, person)
    if (message.type !== 'out') return
    person.racing = false
    room.best.set(person.id, data.best)
    finish(room)
    tellRoster(room)
  }
}

const server = createServer((request, response) => {
  response.writeHead(200, { 'content-type': 'text/plain' })
  response.end('The race server is awake.')
})

const sockets = new WebSocketServer({
  server,
  maxPayload: 1024,
  perMessageDeflate: false,
  verifyClient: ({ origin }) => (SITES.includes(origin) || LOCAL.test(origin)) && sockets.clients.size < MAX_PEOPLE,
})

sockets.on('connection', (socket) => {
  const person = { id: randomBytes(6).toString('hex'), socket, room: null, name: '', color: '', wins: 0, racing: false, gone: false }
  let second = 0
  let count = 0
  socket.alive = true
  const patience = setTimeout(() => person.room ?? dismiss(person, 'no room'), JOIN_WITHIN)

  socket.on('pong', () => {
    socket.alive = true
  })
  socket.on('message', (raw) => {
    if (person.gone) return
    const now = Math.floor(Date.now() / 1000)
    count = now === second ? count + 1 : 1
    second = now
    if (count > MESSAGES_PER_SECOND) {
      dismiss(person, 'too fast')
      return
    }
    let message
    try {
      message = JSON.parse(raw)
    } catch {
      return
    }
    if (message && typeof message === 'object') receive(person, message)
  })
  socket.on('error', () => socket.terminate())
  socket.on('close', () => {
    clearTimeout(patience)
    leave(person)
  })
})

// Phones that lose signal never say goodbye, so check who is still there.
setInterval(() => {
  sockets.clients.forEach((socket) => {
    if (!socket.alive) {
      socket.terminate()
      return
    }
    socket.alive = false
    socket.ping()
  })
}, CHECK_EVERY)

server.listen(PORT, () => console.log(`Races on port ${PORT}`))
