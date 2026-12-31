import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import GameCanvas from '../components/GameCanvas.jsx'
import GameStage from '../components/GameStage.jsx'
import { RaceBoard, RaceList } from '../components/RaceParts.jsx'
import { useGame } from '../context/GameContext.jsx'
import { colorHex, RACER_COLORS, randomName } from '../data/racers.js'
import { COUNTDOWN, createEndlessGame } from '../game/endless.js'
import { sfx } from '../lib/audio.js'
import { isCode, newCode, openRoom } from '../lib/room.js'

// Seconds someone can look at another tab before they are out of the race.
const AWAY_LIMIT = 10

/** Watches a race from inside the game stage, and says when it is over. */
function RaceOverlay({ hud, me, onOver }) {
  const told = useRef(false)
  const over = Boolean(hud?.standings?.every(({ out }) => out))

  useEffect(() => {
    if (!over || told.current) return
    told.current = true
    onOver(hud)
  }, [over, hud, onOver])

  if (!hud) return null
  const leader = hud.standings.find(({ out }) => !out)
  return (
    <>
      <RaceList standings={hud.standings} />
      {hud.countdown && (
        <div className="race-count" role="status">
          {hud.countdown}
        </div>
      )}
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
  const { state, setName, recordEndless } = useGame()
  const [me, setMe] = useState(null)
  const [racers, setRacers] = useState([])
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
  const begin = useCallback(({ round, seed, ids }) => {
    const entrants = ids.map((id) => racersRef.current.find((racer) => racer.id === id)).filter(Boolean)
    const next = {
      round,
      seed,
      startsAt: performance.now() + COUNTDOWN * 1000,
      racers: entrants.map(({ id, name, color }) => ({ id, name, color: colorHex(color) })),
    }
    raceRef.current = next
    setRace(next)
    setResults(null)
  }, [])

  useEffect(() => {
    const live = (data) => (data.round === raceRef.current?.round ? gameRef.current : null)
    const room = openRoom(code, () => outfit.current, {
      onReady: (id) => {
        meRef.current = id
        setMe(id)
      },
      onRacers: (list) => {
        racersRef.current = list
        setRacers(list)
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
        setRacers([])
        setRace(null)
        setResults(null)
        setProblem('dropped')
      },
      onStart: begin,
      onHop: (data) => live(data)?.rivalHop(data.from, data),
      onPress: (data) => live(data)?.rivalPress(data),
      onOut: (data) => live(data)?.rivalOut(data.from, data),
    })
    roomRef.current = room
    // Phones close tabs without much warning, so say goodbye while we can.
    const onHide = () => room.close()
    const onShow = (event) => event.persisted && window.location.reload()
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
      room.close()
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
    const best = hud.standings[0].row
    const mine = hud.standings.find((racer) => racer.me)
    setResults(hud.standings)
    recordEndless({ ...hud, mode: 'Race', label: mine.row === best ? 'Won a race' : 'Lost a race' })
  }, [recordEndless])

  const start = () => {
    sfx.click()
    roomRef.current.start()
  }

  const create = (canvas) => {
    const { round, racers: entrants, seed, startsAt } = race
    const send = (name) => (data) => roomRef.current?.[name]({ ...data, round })
    const game = createEndlessGame(canvas, {
      seed,
      race: { me, racers: entrants, startsAt, onHop: send('hop'), onPress: send('press'), onOut: send('out') },
    })
    gameRef.current = game
    const present = new Set(racersRef.current.map(({ id }) => id))
    entrants.forEach(({ id }) => present.has(id) || game.rivalLeave(id))
    return game
  }

  const running = race && !results
  return (
    <div className="play-page">
      {race ? (
        <GameStage key={race.seed} id={race.seed} createGame={create} canRestart={false}>
          {({ hud }) => running && <RaceOverlay hud={hud} me={me} onOver={onOver} />}
        </GameStage>
      ) : (
        <div className="game-stage">
          <GameCanvas id={code} className="game-canvas" label="The street you will race on" create={(canvas) => createEndlessGame(canvas, { seed: code, preview: true })} />
        </div>
      )}
      {!running && (
        <RaceBoard
          code={code}
          me={me}
          racers={racers}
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
          onStart={start}
        />
      )}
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
