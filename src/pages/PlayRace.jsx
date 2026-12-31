import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import GameCanvas from '../components/GameCanvas.jsx'
import BusRace from '../components/BusRace.jsx'
import Finale from '../components/Finale.jsx'
import GameStage from '../components/GameStage.jsx'
import { ErrandRaceNotes, RaceBoard, RaceList } from '../components/RaceParts.jsx'
import { useGame } from '../context/GameContext.jsx'
import { colorHex, RACER_COLORS, randomName } from '../data/racers.js'
import { raceStory } from '../data/stories.js'
import { createEndlessGame } from '../game/endless.js'
import { createErrandGame } from '../game/errands.js'
import { COUNTDOWN } from '../game/rivals.js'
import { createTripScene } from '../game/tripScene.js'
import { sfx } from '../lib/audio.js'
import { isCode, newCode, openRoom } from '../lib/room.js'

// Seconds someone can look at another tab before they are out of the race.
const AWAY_LIMIT = 10

const GAMES = { endless: createEndlessGame, errands: createErrandGame }
/** Something to look at behind the lobby. */
function createPreview(canvas, game, code) {
  if (game !== 'bus') return GAMES[game](canvas, { seed: code, preview: true })
  const scene = createTripScene(canvas, { preview: true })
  scene.show({ look: 'strip', act: 'ride' })
  return scene
}

const EMPTY = { game: 'endless', racers: [], host: null, phase: 'lobby', rounds: 0 }

/** Watches a race from inside the game stage, and says when it is over. */
function RaceOverlay({ game, hud, me, onOver }) {
  const told = useRef(false)
  const over = Boolean(hud?.standings?.every(({ out }) => out))

  useEffect(() => {
    if (!over || told.current) return
    told.current = true
    onOver(hud)
  }, [over, hud, onOver])

  if (!hud) return null
  const leader = hud.standings.find(({ out }) => !out)
  const count = hud.countdown && (
    <div className="race-count" role="status">
      {hud.countdown}
    </div>
  )
  if (game === 'errands') {
    return (
      <>
        <div className="race-top">
          <RaceList standings={hud.standings} />
          <ErrandRaceNotes hud={hud} leader={leader} />
        </div>
        {count}
      </>
    )
  }
  return (
    <>
      <RaceList standings={hud.standings} />
      {count}
      {hud.signal && (
        <div className={`signal-chip is-${hud.signal.state}`} role="status">
          {hud.signal.state === 'idle' && 'Bump the yellow box to request permission to cross'}
          {hud.signal.state === 'wait' && `WAIT ${hud.signal.seconds}`}
          {hud.signal.state === 'walk' && `WALK ${hud.signal.seconds}`}
        </div>
      )}
      {hud.gameOver && leader && leader.id !== me && (
        <div className="game-banner" role="status">
          <p>You are out. {leader.name} is still walking.</p>
        </div>
      )}
    </>
  )
}

function Room({ code }) {
  const { state, setName, recordEndless, recordErrands, recordTrip } = useGame()
  const [me, setMe] = useState(null)
  const [room, setRoom] = useState(EMPTY)
  const [finale, setFinale] = useState(null)
  const [problem, setProblem] = useState(null)
  const [race, setRace] = useState(null)
  const [results, setResults] = useState(null)
  const roomRef = useRef(null)
  const gameRef = useRef(null)
  const raceRef = useRef(null)
  const meRef = useRef(null)
  const racersRef = useRef([])
  const outfit = useRef(null)
  outfit.current ??= { name: state.settings.name || randomName(), color: RACER_COLORS[0].id }
  const [draft, setDraft] = useState(outfit.current.name)

  /** The server sends this to everyone at once, the person who pressed Start included. */
  const begin = useCallback(({ game, round, seed, ids }) => {
    const entrants = ids.map((id) => racersRef.current.find((racer) => racer.id === id)).filter(Boolean)
    const next = {
      game,
      round,
      seed,
      story: game === 'bus' ? raceStory(code, round) : null,
      startsAt: performance.now() + COUNTDOWN * 1000,
      racers: entrants.map(({ id, name, color }) => ({ id, name, color: colorHex(color) })),
    }
    raceRef.current = next
    setRace(next)
    setResults(null)
    setFinale(null)
  }, [code])

  useEffect(() => {
    const live = (data) => (data.round === raceRef.current?.round ? gameRef.current : null)
    const line = openRoom(code, () => outfit.current, {
      onReady: (id) => {
        meRef.current = id
        setMe(id)
      },
      onRoom: (next) => {
        const list = next.racers
        racersRef.current = list
        setRoom(next)
        if (next.phase !== 'finale') setFinale(null)
        // The host sent everyone back, whatever they were looking at.
        if (next.phase === 'lobby' || next.phase === 'finale') {
          raceRef.current = null
          setRace(null)
          setResults(null)
        }
        outfit.current.color = list.find(({ id }) => id === meRef.current)?.color ?? outfit.current.color
        const present = new Set(list.map(({ id }) => id))
        raceRef.current?.racers.forEach(({ id }) => present.has(id) || gameRef.current?.rivalLeave(id))
      },
      onProblem: setProblem,
      // The race carries on without you, so go back to the room.
      onDrop: () => {
        raceRef.current = null
        racersRef.current = []
        setMe(null)
        setRoom(EMPTY)
        setRace(null)
        setResults(null)
        setFinale(null)
        setProblem('dropped')
      },
      onStart: begin,
      onFinale: setFinale,
      onHop: (data) => live(data)?.rivalHop(data.from, data),
      onPress: (data) => live(data)?.rivalPress(data),
      onHit: (data) => live(data)?.rivalHit(data.from, data),
      onDone: (data) => live(data)?.rivalDone(data.from, data),
      onTrip: (data) => live(data)?.rivalTrip(data.from, data),
      onOut: (data) => live(data)?.rivalOut(data.from, data),
    })
    roomRef.current = line
    // Phones close tabs without much warning, so say goodbye while we can.
    const onHide = () => line.close()
    const onShow = (event) => event.persisted && window.location.reload()
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
      line.close()
      roomRef.current = null
    }
  }, [code, begin])

  // A race cannot wait for someone who has wandered off.
  useEffect(() => {
    let timer = null
    const onChange = () => {
      clearTimeout(timer)
      if (document.hidden) timer = setTimeout(() => gameRef.current?.giveUp(), AWAY_LIMIT * 1000)
    }
    document.addEventListener('visibilitychange', onChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onChange)
    }
  }, [])

  const onOver = useCallback((hud) => {
    setResults(hud.standings)
    const label = hud.standings.find((racer) => racer.me).won ? 'Won a race' : 'Lost a race'
    if (hud.trip) {
      recordTrip(hud.trip, null, label)
      return
    }
    const record = raceRef.current?.game === 'errands' ? recordErrands : recordEndless
    record({ ...hud, mode: 'Race', label })
  }, [recordEndless, recordErrands, recordTrip])

  // The server only listens to the host for these: start, game, lobby and end.
  const ask = (what, data) => {
    sfx.click()
    roomRef.current?.[what](data)
  }

  /** Someone may have left between the start and now. */
  const dropAbsent = (game) => {
    const present = new Set(racersRef.current.map(({ id }) => id))
    raceRef.current?.racers.forEach(({ id }) => present.has(id) || game.rivalLeave(id))
  }

  const create = (canvas) => {
    const { round, racers: entrants, seed, startsAt } = race
    const send = (name) => (data) => roomRef.current?.[name]({ ...data, round })
    const game = GAMES[race.game](canvas, {
      seed,
      race: { me, racers: entrants, startsAt, onHop: send('hop'), onPress: send('press'), onHit: send('hit'), onDone: send('done'), onOut: send('out') },
    })
    gameRef.current = game
    dropAbsent(game)
    return game
  }

  if (finale) {
    return (
      <div className="play-page">
        <Finale finale={finale} me={me} isHost={room.host === me} host={room.racers.find(({ id }) => id === room.host)} onAgain={() => ask('lobby')} />
      </div>
    )
  }

  const running = race && !results
  const board = !running && (
    <RaceBoard
      me={me}
      room={room}
      problem={problem}
      results={results}
      name={draft}
      onName={(name) => {
        setDraft(name)
        setName(name)
        outfit.current.name = name
        roomRef.current?.dress({ name })
      }}
      onColor={(color) => {
        sfx.click()
        roomRef.current?.dress({ color })
      }}
      onAsk={ask}
    />
  )

  if (race?.game === 'bus') {
    return (
      <BusRace
        key={race.seed}
        race={race}
        me={me}
        over={!running}
        onSend={(type, data) => roomRef.current?.[type]({ ...data, round: race.round })}
        onGame={(game) => {
          gameRef.current = game
          if (game) dropAbsent(game)
        }}
        onOver={onOver}
      >
        {board}
      </BusRace>
    )
  }

  return (
    <div className="play-page">
      {race ? (
        <GameStage key={race.seed} id={race.seed} createGame={create} canRestart={false}>
          {({ hud }) => running && <RaceOverlay game={race.game} hud={hud} me={me} onOver={onOver} />}
        </GameStage>
      ) : (
        <div className="game-stage">
          <GameCanvas key={room.game} id={`${code} ${room.game}`} className="game-canvas" label="Where you will race" create={(canvas) => createPreview(canvas, room.game, code)} />
        </div>
      )}
      {board}
    </div>
  )
}

/** Friends race up the same street, live. Anyone with the link is in. */
export default function PlayRace() {
  const { code: given = '' } = useParams()
  const code = given.toUpperCase()
  const [fresh] = useState(newCode)
  if (!isCode(code) || code !== given) return <Navigate to={`/race/${isCode(code) ? code : fresh}`} replace />
  return <Room key={code} code={code} />
}
