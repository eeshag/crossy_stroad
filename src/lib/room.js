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

const keyName = (code) => `crossy-stroad-race-${code}`

/** Gets your wins back if you reload or lose signal. Only this tab has it. */
function savedKey(code) {
  try {
    return sessionStorage.getItem(keyName(code)) ?? undefined
  } catch {
    return undefined
  }
}

export const isCode = (code) => code.length === CODE_LENGTH && [...code].every((letter) => LETTERS.includes(letter))

/**
 * Join a room and stay in it, reconnecting if the line drops. `getOutfit`
 * returns { name, color }. Handlers: onReady(myId), onRoom({ racers, host,
 * phase, game, rounds }), onStart, onHop, onPress, onHit, onDone, onTrip,
 * onOut, onFinale, onDrop() when a working connection is lost, and
 * onProblem('waking' | 'offline' | 'full' | 'elsewhere' | null).
 */
export function openRoom(code, getOutfit, handlers) {
  let closed = false
  let socket = null
  let trying = performance.now()
  let ready = false
  let retry = null
  let turnedAway = false
  let key = savedKey(code)

  const send = (type, data) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type, ...data }))
  }

  const receive = {
    you: ({ id, key: mine }) => {
      key = mine
      try {
        sessionStorage.setItem(keyName(code), mine)
      } catch {
        // Private browsing: a reload starts over with no wins.
      }
      ready = true
      handlers.onProblem(null)
      handlers.onReady(id)
    },
    racers: handlers.onRoom,
    finale: handlers.onFinale,
    // Told in a message, because Render is slow to pass on a closed connection.
    no: ({ reason }) => {
      if (reason !== 'full' && reason !== 'elsewhere') return
      turnedAway = true
      ready = false
      handlers.onDrop()
      handlers.onProblem(reason)
    },
    start: handlers.onStart,
    hop: handlers.onHop,
    press: handlers.onPress,
    hit: handlers.onHit,
    done: handlers.onDone,
    trip: handlers.onTrip,
    out: handlers.onOut,
  }

  function connect() {
    const line = new WebSocket(SERVER)
    socket = line
    line.onopen = () => send('join', { code, key, ...getOutfit() })
    line.onmessage = ({ data }) => {
      if (closed || line !== socket) return
      const message = JSON.parse(data)
      receive[message.type]?.(message)
    }
    line.onclose = () => {
      if (closed || turnedAway) return
      if (ready) {
        ready = false
        trying = performance.now()
        handlers.onDrop()
      }
      retry = setTimeout(connect, RETRY)
    }
  }

  const watch = setInterval(() => {
    if (ready || turnedAway) return
    const waited = performance.now() - trying
    if (waited > SLOW) handlers.onProblem(waited > GIVE_UP ? 'offline' : 'waking')
  }, 1000)
  const here = setInterval(() => document.hidden || send('here'), STILL_HERE)

  connect()

  return {
    start: () => send('start'),
    game: (game) => send('game', { game }),
    lobby: () => send('lobby'),
    end: () => send('end'),
    dress: (changes) => send('dress', changes),
    hop: (data) => send('hop', data),
    press: (data) => send('press', data),
    hit: (data) => send('hit', data),
    done: (data) => send('done', data),
    trip: (data) => send('trip', data),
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
