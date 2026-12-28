import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import GameStage from '../components/GameStage.jsx'
import { getScenario } from '../data/scenarios.js'
import { pickGameOver } from '../data/gameOver.js'
import { useGame } from '../context/GameContext.jsx'
import { createSomewhereGame } from '../game/somewhere.js'
import { sfx } from '../lib/audio.js'

function SomewhereOverlay({ hud, action, reset, scenario, challenge, onFinish }) {
  const recorded = useRef(false)

  useEffect(() => {
    if (hud?.gameOver && !recorded.current) {
      recorded.current = true
      onFinish(hud)
    }
    if (hud && !hud.gameOver) recorded.current = false
  }, [hud, onFinish])

  const ending = hud?.gameOver && !hud.won ? pickGameOver(hud.cause) : null

  return (
    <>
      <div className="game-hud">
        <div>
          <span>Goal</span>
          <strong>{scenario.destination}</strong>
        </div>
        <div>
          <span>Time</span>
          <strong>{Math.ceil(hud?.timeLeft ?? scenario.timeLimit)}s</strong>
        </div>
        <div>
          <span>Walk</span>
          <strong>{scenario.walkMiles} mi</strong>
        </div>
      </div>

      <div className="route-chip">
        {scenario.start} → {scenario.destination} · {scenario.straightMiles} mi straight / {scenario.walkMiles} mi walk
      </div>

      {!hud?.started && !hud?.gameOver && (
        <div className="game-banner">
          <p>Reach {scenario.destination}. Forward is toward the top of the map.</p>
        </div>
      )}

      {hud?.onBus && scenario.requiresBus && !hud.gameOver && (
        <button type="button" className="btn btn-primary bus-btn" onClick={action}>
          {hud.waitingBus ? `Bus in ${Math.ceil(hud.busTimer)}s` : 'Wait for bus'}
        </button>
      )}

      {hud?.gameOver && (
        <div className="game-over-card">
          <p className="eyebrow">{hud.won ? 'Arrived' : ending.title}</p>
          <h2>{hud.won ? `You reached ${scenario.destination}.` : ending.message}</h2>
          <p>
            {scenario.straightMiles} miles as the crow flies. {scenario.walkMiles} miles on foot.
          </p>
          <p className="explain">{hud.won ? scenario.concept : ending.explanation}</p>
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
              Retry
            </button>
            <Link to={challenge ? '/challenges' : '/somewhere'} className="btn btn-ghost">
              Back
            </Link>
          </div>
        </div>
      )}
    </>
  )
}

export default function PlaySomewhere({ scenarioOverride = null, challenge = null }) {
  const { id } = useParams()
  const scenario = scenarioOverride ?? getScenario(id)
  const { recordSomewhere, recordChallenge } = useGame()

  return (
    <div className="play-page">
      <GameStage
        id={`${scenario.id}/${challenge?.id ?? ''}`}
        createGame={(canvas) => createSomewhereGame(canvas, { scenario })}
      >
        {({ hud, action, reset }) => (
          <SomewhereOverlay
            hud={hud}
            action={action}
            reset={reset}
            scenario={scenario}
            challenge={challenge}
            onFinish={(result) => {
              if (challenge) recordChallenge(challenge, result)
              else recordSomewhere(scenario, result)
            }}
          />
        )}
      </GameStage>
    </div>
  )
}
