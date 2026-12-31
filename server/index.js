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
// How many people and rounds a room remembers, the ones who left included.
const MAX_RECORDS = 40
const MAX_ROUNDS = 200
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

const near = (...values) => values.every((value) => Number.isInteger(value) && Math.abs(value) <= 1e5)
const finite = (...values) => values.every(Number.isFinite)
const pose = (how) => (how === 'hit' || how === 'fall' ? how : null)
// Errands in a race, and the most milliseconds one can take. See src/data/racers.js.
const ERRANDS = 5
const LONGEST = 1e6
// Pages of a bus trip, which are only ever compared, never shown.
const PAGE = /^[a-zA-Z]{1,24}$/
const isPage = (value) => typeof value === 'string' && PAGE.test(value)

// What racers may tell each other in each game. Only these fields are passed on.
const RELAYED = {
  endless: {
    hop: ({ round, row, col }) => whole(row, 1e5) && whole(col, 10) && { round, row, col },
    press: ({ round, row, at }) => whole(row, 1e5) && finite(at) && { round, row, at },
    out: ({ round, row, best, x, y, how }) => whole(row, 1e5) && whole(best, 1e5) && finite(x, y) && { round, row, best, x, y, how: pose(how) },
  },
  errands: {
    hop: ({ round, row, col }) => near(row, col) && { round, row, col },
    press: ({ round, x, y, at }) => near(x, y) && finite(at) && { round, x, y, at },
    hit: ({ round, x, y, col, row }) => finite(x, y) && near(col, row) && { round, x, y, col, row },
    done: ({ round, done, at }) => whole(done, ERRANDS) && whole(at, LONGEST) && { round, done, at },
    out: ({ round, done, at, x, y, how }) => whole(done, ERRANDS) && whole(at, LONGEST) && finite(x, y) && { round, done, at, x, y, how: pose(how) },
  },
  bus: {
    trip: ({ round, page, walk, clock }) => isPage(page) && (walk === null || isPage(walk)) && whole(clock, 1e5) && { round, page, walk, clock },
    hop: ({ round, row, col }) => near(row, col) && { round, row, col },
    out: ({ round, arrived, spare, at }) => typeof arrived === 'boolean' && near(spare) && whole(at, LONGEST) && { round, arrived, spare, at },
  },
}
// How well someone did, and for a tie, how many milliseconds it took. Nothing
// at all means they cannot win.
const RESULT = {
  endless: ({ best }) => ({ best, at: 0 }),
  errands: ({ done, at }) => ({ best: done, at }),
  bus: ({ arrived, spare, at }) => (arrived ? { best: spare, at } : null),
}

function send(person, message) {
  if (person.socket.readyState === 1) person.socket.send(JSON.stringify(message))
}

function tellAll(room, message, except = null) {
  room.people.forEach((person) => person !== except && send(person, message))
}

/** Whoever has been here longest runs the room. */
function hostOf(room) {
  return [...room.people].reduce((host, person) => (person.record.seat < host.record.seat ? person : host))
}

function tellRoster(room) {
  if (!room.people.size) return
  tellAll(room, {
    type: 'racers',
    phase: room.phase,
    game: room.game,
    host: hostOf(room).record.id,
    rounds: room.history.length,
    racers: [...room.people].map(({ racing, record: { id, name, color, wins } }) => ({ id, name, color, wins, racing })),
  })
}

/** Once nobody is still walking, whoever did best wins the round. */
function finish(room) {
  const people = [...room.people]
  if (room.phase !== 'racing' || people.some(({ racing }) => racing)) return
  const racers = people.map(({ record }) => record).filter(({ id }) => room.best.has(id))
  const [top] = racers.map(({ id }) => room.best.get(id)).sort((a, b) => b.best - a.best || a.at - b.at)
  const winners = racers.filter(({ id }) => room.best.get(id).best === top.best && room.best.get(id).at === top.at)
  winners.forEach((record) => {
    record.wins += 1
  })
  if (winners.length && room.history.length < MAX_ROUNDS) room.history.push(winners.map(({ id }) => id))
  room.phase = 'results'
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

function join(person, { code, name, color, key }) {
  if (typeof code !== 'string' || !CODE.test(code)) return dismiss(person, 'bad room')
  const room = rooms.get(code) ?? { code, people: new Set(), records: new Set(), seats: 0, phase: 'lobby', game: 'endless', round: 0, best: new Map(), history: [] }
  // Someone who lost their connection gets their wins and their place back.
  let record = typeof key === 'string' && [...room.records].find((item) => item.key === key)
  const before = record && [...room.people].find((other) => other.record === record)
  if (before) dismiss(before, 'elsewhere')
  if (room.people.size >= ROOM_SIZE) return dismiss(person, 'full')
  if (!record) {
    record = { id: randomBytes(6).toString('hex'), key: randomBytes(16).toString('hex'), seat: room.seats, wins: 0, raced: false }
    room.seats += 1
    room.records.add(record)
  }
  record.name = cleanName(name)
  record.color = freeColor(room, color)
  rooms.set(code, room)
  person.room = room
  person.record = record
  room.people.add(person)
  if (room.records.size > MAX_RECORDS) room.records.delete([...room.records].find((item) => ![...room.people].some((other) => other.record === item)))
  send(person, { type: 'you', id: record.id, key: record.key })
  tellRoster(room)
}

function freeColor(room, wanted) {
  const taken = new Set([...room.people].map(({ record }) => record.color))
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
  if (room.people.size < 2 || room.phase !== 'lobby') return
  room.phase = 'racing'
  room.round += 1
  room.best = new Map()
  room.people.forEach((person) => {
    person.racing = true
    person.record.raced = true
  })
  tellAll(room, { type: 'start', game: room.game, round: room.round, seed: randomBytes(6).toString('hex'), ids: [...room.people].map(({ record }) => record.id) })
  tellRoster(room)
}

/** Pick what the next race is. */
function choose(room, { game }) {
  if (room.phase !== 'lobby' || typeof game !== 'string' || !Object.hasOwn(RELAYED, game)) return
  room.game = game
  tellRoster(room)
}

/** Back to the lobby, where new people can get in before the next race. */
function reopen(room) {
  if (room.phase !== 'results' && room.phase !== 'finale') return
  if (room.phase === 'finale') {
    const here = new Set([...room.people].map(({ record }) => record))
    room.records = here
    here.forEach((record) => Object.assign(record, { wins: 0, raced: false }))
    room.history = []
  }
  room.phase = 'lobby'
  tellRoster(room)
}

/** The end of the game: every round's winners, and what they add up to. */
function end(room) {
  if (!room.history.length || (room.phase !== 'results' && room.phase !== 'lobby')) return
  room.phase = 'finale'
  const standings = [...room.records]
    .filter(({ raced }) => raced)
    .sort((a, b) => b.wins - a.wins || a.seat - b.seat)
    .slice(0, ROOM_SIZE)
    .map(({ id, name, color, wins }) => ({ id, name, color, wins }))
  tellAll(room, { type: 'finale', standings, history: room.history })
  tellRoster(room)
}

const HOST_ONLY = { start, game: choose, lobby: reopen, end }

function receive(person, message) {
  const { room } = person
  if (!room) {
    if (message.type === 'join') join(person, message)
    return
  }
  if (message.type === 'bye') dismiss(person, 'bye')
  else if (Object.hasOwn(HOST_ONLY, message.type)) {
    if (hostOf(room) === person) HOST_ONLY[message.type](room, message)
  } else if (message.type === 'dress') {
    const { record } = person
    if (message.name !== undefined) record.name = cleanName(message.name)
    if (COLORS.includes(message.color) && ![...room.people].some((other) => other.record.color === message.color)) record.color = message.color
    tellRoster(room)
  } else if (Object.hasOwn(RELAYED[room.game], message.type)) {
    if (!person.racing || message.round !== room.round) return
    const data = RELAYED[room.game][message.type](message)
    if (!data) return
    tellAll(room, { type: message.type, from: person.record.id, ...data }, person)
    if (message.type !== 'out') return
    person.racing = false
    const result = RESULT[room.game](data)
    if (result) room.best.set(person.record.id, result)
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
  const person = { socket, room: null, record: null, racing: false, gone: false }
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
