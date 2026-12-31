import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import GameCanvas from '../components/GameCanvas.jsx'
import GameStage from '../components/GameStage.jsx'
import { RaceBoard, RaceList } from '../components/RaceParts.jsx'
import { useGame } from '../context/GameContext.jsx'
import { colorHex, freeColor, randomName } from '../data/racers.js'
import { COUNTDOWN, createEndlessGame } from '../game/endless.js'
import { sfx } from '../lib/audio.js'
import { isCode, newCode, openRoom } from '../lib/room.js'

// Seconds someone can look at another tab before they are out of the race.
const AWAY_LIMIT = 10
// Two people pressing Start together: the lower seed wins, if it is this soon.
const SAME_MOMENT = 2000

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
  const profile = useRef(null)
  profile.current ??= { name: state.settings.name || randomName(), color: 'yellow', wins: 0, racing: false, round: 0 }
  const [draft, setDraft] = useState(profile.current.name)

  const update = useCallback((changes) => {
    profile.current = { ...profile.current, ...changes }
    roomRef.current?.setProfile(profile.current)
  }, [])

  /** Everyone runs this, the person who pressed Start included. */
  const begin = useCallback(({ round, seed, ids }) => {
    const current = raceRef.current
    const now = performance.now()
    if (!ids.includes(meRef.current) || round < profile.current.round) return
    if (current?.round === round && (seed >= current.seed || now - current.heard > SAME_MOMENT)) return
    const entrants = ids.map((id) => racersRef.current.find((racer) => racer.id === id)).filter(Boolean)
    if (entrants.length < 2) return
    const next = {
      round,
      seed,
      heard: now,
      startsAt: now + COUNTDOWN * 1000,
      racers: entrants.map(({ id, name, color }) => ({ id, name, color: colorHex(color) })),
    }
    raceRef.current = next
    setRace(next)
    setResults(null)
    update({ racing: true, round })
  }, [update])

  useEffect(() => {
    const live = (data) => (data.round === raceRef.current?.round ? gameRef.current : null)
    const room = openRoom(code, profile.current, {
      onReady: (id) => {
        meRef.current = id
        setMe(id)
      },
      onRacers: (list) => {
        racersRef.current = list
        setRacers(list)
        if (list.length > 1) setProblem(null)
        const present = new Set(list.map(({ id }) => id))
        raceRef.current?.racers.forEach(({ id }) => present.has(id) || gameRef.current?.rivalLeave(id))
        // Two people who joined at once can turn up in the same color.
        if (present.has(meRef.current)) {
          const color = freeColor(list, meRef.current)
          if (color !== list.find(({ id }) => id === meRef.current).color) update({ color })
        }
      },
      onProblem: setProblem,
      onStart: begin,
      onHop: (data, id) => live(data)?.rivalHop(id, data),
      onPress: (data) => live(data)?.rivalPress(data),
      onOut: (data, id) => live(data)?.rivalOut(id, data),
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
  }, [code, begin, update])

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
    update({ racing: false, wins: profile.current.wins + (mine.row === best ? 1 : 0) })
    recordEndless({ ...hud, mode: 'Race', label: mine.row === best ? 'Won a race' : 'Lost a race' })
  }, [recordEndless, update])

  const start = () => {
    sfx.click()
    const data = {
      round: Math.max(...racers.map(({ round }) => round)) + 1,
      seed: `${code} ${newCode()}`,
      ids: racers.map(({ id }) => id),
    }
    roomRef.current.start(data)
    begin(data)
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
            update({ name })
          }}
          onColor={(color) => {
            sfx.click()
            update({ color })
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
