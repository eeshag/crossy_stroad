import { ArrowUp } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import GameStage from '../components/GameStage.jsx'
import { pickGameOver } from '../data/gameOver.js'
import { useGame } from '../context/GameContext.jsx'
import { createSomewhereGame } from '../game/somewhere.js'
import { sfx } from '../lib/audio.js'

function tramText({ waiting, seconds }) {
  return waiting ? `Tram in ${seconds}s` : 'Wait for the tram'
}

function Hud({ hud, scenario }) {
  if (scenario.utopia) {
    return (
      <div className="game-hud">
        <div>
          <span>Errands</span>
          <strong>
            {hud?.errands.done ?? 0}/{hud?.errands.count ?? 5}
          </strong>
        </div>
        <div>
          <span>Nice things</span>
          <strong>
            {hud?.nice.done ?? 0}/{hud?.nice.count ?? 7}
          </strong>
        </div>
        <div>
          <span>Time limit</span>
          <strong>None</strong>
        </div>
      </div>
    )
  }
  const time = Math.ceil(hud?.timeLeft ?? scenario.timeLimit)
  return (
    <div className="game-hud">
      <div>
        <span>Goal</span>
        <strong>{scenario.destination}</strong>
      </div>
      <div className={time <= 10 ? 'is-urgent' : undefined}>
        <span>Time</span>
        <strong>{time}s</strong>
      </div>
    </div>
  )
}

function Result({ hud, scenario }) {
  const ending = hud.won ? null : pickGameOver(hud.cause)
  if (scenario.utopia) {
    const { done, count } = hud.nice
    return (
      <>
        <p className="eyebrow">Home already</p>
        <h2>Five errands, no car.</h2>
        <p>
          {hud.distance.toLocaleString()} feet, and {done} of {count} nice things along the way.
          {done < count ? ' The rest will still be there tomorrow.' : ' That was all of them.'}
        </p>
        <p className="explain">{scenario.concept}</p>
      </>
    )
  }
  return (
    <>
      <p className="eyebrow">{hud.won ? 'Arrived' : ending.title}</p>
      <h2>{hud.won ? `You reached ${scenario.destination.replace('The', 'the')}.` : ending.message}</h2>
      <p>
        {scenario.straightMiles} miles as the crow flies. {scenario.walkMiles} miles on foot.
        {hud.deadEnds ? ` ${hud.deadEnds} cul-de-sacs.` : ''}
      </p>
      <p className="explain">{hud.won ? scenario.concept : ending.explanation}</p>
    </>
  )
}

function SomewhereOverlay({ hud, action, reset, scenario, onFinish }) {
  const recorded = useRef(false)

  useEffect(() => {
    if (hud?.gameOver && !recorded.current) {
      recorded.current = true
      onFinish(hud)
    }
    if (hud && !hud.gameOver) recorded.current = false
  }, [hud, onFinish])

  return (
    <>
      <Hud hud={hud} scenario={scenario} />

      {!hud?.started && !hud?.gameOver && (
        <div className={hud?.wayOut ? 'game-banner is-low' : 'game-banner'}>
          <p>{scenario.intro}</p>
        </div>
      )}

      {hud?.talk && (
        <div className="talk-chip" role="status">
          <strong>{hud.talk.name}</strong>
          <p>{hud.talk.text}</p>
        </div>
      )}

      {hud?.started && hud.notice && !hud.talk && !hud.gameOver && (
        <div className="route-chip" role="status">
          {hud.notice}
        </div>
      )}

      {hud?.wayOut && !hud.gameOver && (
        <div className="errand-chip">
          <ArrowUp size={34} strokeWidth={3.5} style={{ transform: `rotate(${hud.wayOut.angle}deg)` }} />
          <div>
            <strong>{hud.wayOut.last ? scenario.destination : 'The way out'}</strong>
            <span>{hud.wayOut.feet} ft, if you could walk straight there</span>
          </div>
        </div>
      )}

      {hud?.tram && (
        <button type="button" className="btn btn-primary bus-btn" onClick={action}>
          {tramText(hud.tram)}
        </button>
      )}

      {hud?.gameOver && (
        <div className="game-over-card">
          <Result hud={hud} scenario={scenario} />
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                sfx.click()
                recorded.current = false
                reset()
              }}
            >
              {scenario.utopia ? 'Do it again' : 'Retry'}
            </button>
            <Link to="/challenges" className="btn btn-ghost">
              Back
            </Link>
          </div>
        </div>
      )}
    </>
  )
}

/** Side streets that are a walk across a map. */
export default function PlaySomewhere({ scenario, challenge }) {
  const { recordChallenge } = useGame()

  return (
    <div className="play-page">
      <GameStage id={challenge.id} createGame={(canvas) => createSomewhereGame(canvas, { scenario })}>
        {({ hud, action, reset }) => (
          <SomewhereOverlay
            hud={hud}
            action={action}
            reset={reset}
            scenario={scenario}
            onFinish={(result) => recordChallenge(challenge, result)}
          />
        )}
      </GameStage>
    </div>
  )
}
