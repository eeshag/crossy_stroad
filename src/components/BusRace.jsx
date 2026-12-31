import { useCallback, useEffect, useRef, useState } from 'react'
import { startTrip } from '../data/trip.js'
import { COUNTDOWN } from '../game/rivals.js'
import PlayBus from '../pages/PlayBus.jsx'
import { RaceList } from './RaceParts.jsx'

// Seconds the others get after someone arrives, and the longest race there is.
const LAST_CALL = 60
const LONGEST = 300
const TICK = 150
// Steps kept for someone walking where you are, until they can be shown.
const KEPT_MOVES = 8

/** Whoever has the most time to spare is first, then whoever got there first. */
function rank(racers) {
  const all = [...racers].sort((a, b) => Number(b.arrived) - Number(a.arrived) || (a.arrived ? b.spare - a.spare || a.at - b.at : 0))
  const [top] = all
  return all.map((racer) => ({ ...racer, finished: racer.arrived, won: racer.arrived && racer.spare === top.spare && racer.at === top.at }))
}

function noteFor({ standings, left, started }) {
  if (!started) return null
  const first = standings.find(({ arrived }) => arrived)
  const mine = standings.find(({ me }) => me)
  const walking = standings.find(({ me, out }) => !me && !out)
  if (mine.out) return walking && `Waiting for ${walking.name}. ${left}s left.`
  if (left > LAST_CALL) return null
  return first ? `${first.name} is there. ${left}s left.` : `${left}s left.`
}

/**
 * Take the Bus against your friends: everyone gets the same story and makes
 * their own choices. `race` is { racers: [{ id, name, color }], seed, startsAt,
 * story }. onSend(type, data) tells the others, onGame hands over what to call
 * when they tell you, and onOver gets the results once everyone is done.
 */
export default function BusRace({ race, me, over, onSend, onGame, onOver, children }) {
  const people = useRef(null)
  const told = useRef(false)
  // The parent makes new functions as it goes, and only the latest matter.
  const say = useRef({ onSend, onGame, onOver })
  useEffect(() => {
    say.current = { onSend, onGame, onOver }
  })

  const raceTime = useCallback(() => (performance.now() - race.startsAt) / 1000, [race])

  /** Your race is over, whether or not you got there. */
  const stop = useCallback((trip) => {
    const mine = people.current?.get(me)
    if (!mine || mine.out) return
    const arrived = trip?.ending === 'won'
    const at = Math.max(0, Math.round(raceTime() * 1000))
    Object.assign(mine, { out: true, arrived, spare: arrived ? trip.deadline - trip.clock : 0, at })
    say.current.onSend('out', { arrived, spare: mine.spare, at })
  }, [me, raceTime])

  const look = useCallback(() => {
    const time = raceTime()
    const list = [...people.current.values()]
    const ends = Math.min(LONGEST, ...list.filter(({ arrived }) => arrived).map(({ at }) => at / 1000 + LAST_CALL))
    return {
      standings: rank(list),
      started: time >= 0,
      countdown: time >= 0 ? null : Math.max(1, Math.min(3, Math.ceil(-time - 0.5))),
      left: Math.max(0, Math.ceil(ends - time)),
    }
  }, [raceTime])

  const [view, setView] = useState({ standings: [], started: false, countdown: Math.floor(COUNTDOWN), left: LONGEST })

  useEffect(() => {
    const start = startTrip(race.story)
    people.current = new Map(
      race.racers.map((racer) => [racer.id, { ...racer, me: racer.id === me, spot: 0, page: start.page, walk: null, clock: start.clock, trip: start, moves: [], out: false, arrived: false, spare: 0, at: 0 }]),
    )
    ;[...people.current.values()].filter((person) => !person.me).forEach((person, i) => {
      person.spot = i
    })
    const other = (id) => {
      const person = people.current.get(id)
      return person && !person.out ? person : null
    }
    say.current.onGame({
      rivalTrip(id, { page, walk, clock }) {
        const person = other(id)
        if (person) Object.assign(person, { page, walk, clock, moves: [] })
      },
      rivalHop(id, { col, row }) {
        const person = other(id)
        if (person) person.moves = [...person.moves, { col, row }].slice(-KEPT_MOVES)
      },
      rivalOut(id, { arrived, spare, at }) {
        const person = other(id)
        if (person) Object.assign(person, { arrived, spare, at, out: true, walk: null })
      },
      rivalLeave: (id) => people.current.delete(id),
      giveUp: () => stop(null),
    })
    const timer = setInterval(() => {
      let next = look()
      if (next.left <= 0) {
        stop(null)
        next = look()
      }
      setView(next)
      if (told.current || !next.standings.every(({ out }) => out)) return
      told.current = true
      say.current.onOver({ standings: next.standings, trip: people.current.get(me).trip })
    }, TICK)
    return () => {
      clearInterval(timer)
      say.current.onGame(null)
    }
  }, [race, me, look, stop])

  const onTrip = useCallback((trip) => {
    const mine = people.current?.get(me)
    if (!mine || mine.out) return
    const place = { page: trip.ending === 'won' ? 'arrived' : (trip.ending ?? trip.page), walk: trip.walk?.id ?? null, clock: trip.clock }
    Object.assign(mine, place, { trip })
    say.current.onSend('trip', place)
    if (trip.ending) stop(trip)
  }, [me, stop])

  const onHop = useCallback((data) => say.current.onSend('hop', data), [])
  /** Everyone else, as they are right now. The 3D scenes ask on every frame. */
  const friends = useCallback(() => [...(people.current?.values() ?? [])].filter((person) => !person.me), [])

  const out = Boolean(view.standings.find((racer) => racer.me)?.out)
  const note = noteFor(view)
  const { color } = race.racers.find(({ id }) => id === me)
  return (
    <PlayBus race={{ seed: race.seed, story: race.story, color, ready: view.started, over, out, friends, onTrip, onHop }}>
      {!over && (
        <div className="bus-race-top">
          <RaceList standings={view.standings} />
          {note && <p role="status">{note}</p>}
        </div>
      )}
      {!over && view.countdown && (
        <div className="race-count" role="status">
          {view.countdown}
        </div>
      )}
      {children}
    </PlayBus>
  )
}
