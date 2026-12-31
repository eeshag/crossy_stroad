// Everyone in a race talks through a small server; see server/index.js.
const SERVER = import.meta.env.VITE_RACE_SERVER ?? (import.meta.env.DEV ? 'ws://localhost:8787' : 'wss://crossy-stroad-races.onrender.com')
// No vowels, so a room code never spells anything.
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'
const CODE_LENGTH = 6
// The server naps when nobody is racing, and takes about a minute to wake up.
const SLOW = 3000
const GIVE_UP = 100000
const RETRY = 2000
// Sent while someone is looking at the room, so the server stays awake.
const STILL_HERE = 60000

export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  return [...bytes].map((byte) => LETTERS[byte % LETTERS.length]).join('')
}

export const isCode = (code) => code.length === CODE_LENGTH && [...code].every((letter) => LETTERS.includes(letter))

/**
 * Join a room and stay in it, reconnecting if the line drops. `getOutfit`
 * returns { name, color }. Handlers: onReady(myId), onRacers(list), onStart,
 * onHop, onPress, onOut, onDrop() when a working connection is lost, and
 * onProblem('waking' | 'offline' | 'full' | null).
 */
export function openRoom(code, getOutfit, handlers) {
  let closed = false
  let socket = null
  let trying = performance.now()
  let ready = false
  let retry = null
  let full = false

  const send = (type, data) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...data }))
  }

  const receive = {
    you: ({ id }) => {
      ready = true
      handlers.onProblem(null)
      handlers.onReady(id)
    },
    racers: ({ racers }) => handlers.onRacers(racers),
    // Told in a message, because Render is slow to pass on a closed connection.
    no: ({ reason }) => {
      if (reason !== 'full') return
      full = true
      handlers.onProblem('full')
    },
    start: handlers.onStart,
    hop: handlers.onHop,
    press: handlers.onPress,
    out: handlers.onOut,
  }

  function connect() {
    const line = new WebSocket(SERVER)
    socket = line
    line.onopen = () => send('join', { code, ...getOutfit() })
    line.onmessage = ({ data }) => {
      if (closed || line !== socket) return
      const message = JSON.parse(data)
      receive[message.type]?.(message)
    }
    line.onclose = () => {
      if (closed || full) return
      if (ready) {
        ready = false
        trying = performance.now()
        handlers.onDrop()
      }
      retry = setTimeout(connect, RETRY)
    }
  }

  const watch = setInterval(() => {
    if (ready || full) return
    const waited = performance.now() - trying
    if (waited > SLOW) handlers.onProblem(waited > GIVE_UP ? 'offline' : 'waking')
  }, 1000)
  const here = setInterval(() => document.hidden || send('here'), STILL_HERE)

  connect()

  return {
    start: () => send('start'),
    dress: (changes) => send('dress', changes),
    hop: (data) => send('hop', data),
    press: (data) => send('press', data),
    out: (data) => send('out', data),
    close() {
      send('bye')
      closed = true
      clearTimeout(retry)
      clearInterval(watch)
      clearInterval(here)
      socket.close()
    },
  }
}
