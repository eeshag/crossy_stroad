import { getRelaySockets, joinRoom } from 'trystero'
import { cleanName, MAX_RACERS } from '../data/racers.js'

// Racers' browsers talk straight to each other. Public relays only introduce
// them, so there is no server or account behind this. This is the one file
// that knows how players are connected.
const APP = 'crossy-stroad.vercel.app'
// No vowels, so a room code never spells anything.
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'
const CODE_LENGTH = 5
const RELAY_PATIENCE = 12000

export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  return [...bytes].map((byte) => LETTERS[byte % LETTERS.length]).join('')
}

export const isCode = (code) => code.length === CODE_LENGTH && [...code].every((letter) => LETTERS.includes(letter))

// Leaving takes a moment, and a room cannot be joined again until it is done.
let leaving = Promise.resolve()

const whole = (value, max) => Number.isInteger(value) && value >= 0 && value <= max
const isSpot = (data) => whole(data?.round, 1e6) && whole(data.row, 1e5)

/**
 * Join a room. Handlers: onReady(myId), onRacers(list), onProblem(kind),
 * onStart, onHop, onPress and onOut; the last four get (data, racerId).
 * Anything malformed from another browser is dropped here.
 */
export function openRoom(code, profile, handlers) {
  let closed = false
  let room = null
  let racer = null
  let actions = {}
  let patience = null

  async function open() {
    await leaving
    if (closed) return
    // Every tab is its own racer, so two windows can race each other.
    room = joinRoom({ appId: APP, identity: 'none', maxUsers: MAX_RACERS, relayConfig: { warnOnRelayFailure: false } }, code)
    room.onError(({ code: kind }) => {
      if (kind === 'room-full' && !Object.keys(room.getPeers()).length) handlers.onProblem('full')
      else if (kind === 'relay-failed' || kind === 'identity-failed') handlers.onProblem('offline')
      else if (kind === 'peer-connect-failed') handlers.onProblem('blocked')
    })

    racer = room.makeUserState('racer')
    const listen = (name, check, handler) => {
      actions[name] = room.makeAction(name)
      actions[name].onMessage((data, { userId }) => {
        if (!closed && check(data)) handler(data, userId)
      })
    }
    listen('start', (data) => whole(data?.round, 1e6) && typeof data.seed === 'string' && Array.isArray(data.ids) && data.ids.length <= MAX_RACERS, handlers.onStart)
    listen('hop', (data) => isSpot(data) && whole(data.col, 10), handlers.onHop)
    listen('press', (data) => isSpot(data) && Number.isFinite(data.at), handlers.onPress)
    listen('out', (data) => isSpot(data) && Number.isFinite(data.x) && Number.isFinite(data.y) && whole(data.best, 1e5), handlers.onOut)

    const { userId: me } = await room.getSelf()
    if (closed) return
    const tell = () => {
      if (closed) return
      const everyone = Object.entries(racer.getAll()).filter(([, value]) => value)
      handlers.onRacers(
        everyone
          .map(([id, value]) => ({
            id,
            name: cleanName(value.name) || 'Someone',
            color: String(value.color),
            wins: whole(value.wins, 1e5) ? value.wins : 0,
            racing: value.racing === true,
            round: whole(value.round, 1e6) ? value.round : 0,
          }))
          .sort((a, b) => (a.id < b.id ? -1 : 1)),
      )
    }
    racer.onChange(tell)
    // Their entry is cleaned up just after this fires.
    room.onUserLeave(() => setTimeout(tell, 0))
    handlers.onReady(me)
    racer.set(profile)
    patience = setTimeout(() => {
      const heard = Object.values(getRelaySockets()).some((socket) => socket?.readyState === WebSocket.OPEN)
      if (!heard) handlers.onProblem('offline')
    }, RELAY_PATIENCE)
  }

  open().catch((error) => {
    console.error('Could not open the room', error)
    if (!closed) handlers.onProblem('offline')
  })

  const send = (name, data) => {
    // Someone closing their tab mid-send is not worth reporting.
    if (!closed) actions[name]?.send(data).catch(() => {})
  }

  return {
    setProfile: (next) => {
      if (!closed) racer?.set(next)
    },
    start: (data) => send('start', data),
    hop: (data) => send('hop', data),
    press: (data) => send('press', data),
    out: (data) => send('out', data),
    close() {
      closed = true
      clearTimeout(patience)
      if (room) leaving = room.leave().catch(() => {})
    },
  }
}
