import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import GameStage from '../components/GameStage.jsx'
import { pickGameOver } from '../data/gameOver.js'
import { useGame } from '../context/GameContext.jsx'
import { createEndlessGame } from '../game/endless.js'
import { sfx } from '../lib/audio.js'

function EndlessOverlay({ hud, reset, lanes, highScore, onFinish }) {
  const recorded = useRef(false)

  useEffect(() => {
    if (hud?.gameOver && !recorded.current) {
      recorded.current = true
      onFinish(hud)
    }
    if (hud && !hud.gameOver) recorded.current = false
  }, [hud, onFinish])

  const ending = hud?.gameOver ? pickGameOver(hud.won ? 'default' : hud.cause) : null

  return (
    <>
      <div className="game-hud">
        <div>
          <span>Score</span>
          <strong>{hud?.score ?? 0}</strong>
        </div>
        <div>
          <span>Best</span>
          <strong>{highScore}</strong>
        </div>
        <div>
          <span>Distance</span>
          <strong>{hud?.distance ?? 0} ft</strong>
        </div>
        {lanes && (
          <div>
            <span>Time</span>
            <strong>{Math.ceil(hud?.timeLeft ?? 75)}s</strong>
          </div>
        )}
      </div>

      {hud?.signal && (
        <div className={`signal-chip is-${hud.signal.state}`} role="status">
          {hud.signal.state === 'idle' && 'Bump the yellow box to request permission to cross'}
          {hud.signal.state === 'wait' && `WAIT ${hud.signal.seconds}`}
          {hud.signal.state === 'walk' && `WALK ${hud.signal.seconds}`}
        </div>
      )}

      {!hud?.started && !hud?.gameOver && (
        <div className="game-banner">
          <p>{lanes ? 'Cross the widening stroad before time runs out.' : 'Press W, ↑, or tap to start hopping. Do not stand still for long.'}</p>
        </div>
      )}

      {hud?.gameOver && (
        <div className="game-over-card">
          <p className="eyebrow">{hud.won ? 'Challenge clear' : ending.title}</p>
          <h2>{hud.won ? 'You crossed the extra lanes.' : ending.message}</h2>
          <p>
            Score {hud.score} · {hud.distance} ft
          </p>
          {!hud.won && hud.headline && (
            <div className="headline">
              <span>The Suburban Times</span>
              <strong>{hud.headline}</strong>
            </div>
          )}
          {!hud.won && (
            <p className="explain">
              <strong>{ending.concept}.</strong> {ending.explanation}
            </p>
          )}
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
            <Link to="/modes" className="btn btn-ghost">
              Modes
            </Link>
          </div>
        </div>
      )}
    </>
  )
}

export default function PlayEndless({ challenge = null }) {
  const { state, recordEndless, recordChallenge } = useGame()
  const lanes = challenge === 'lanes'

  return (
    <div className="play-page">
      <GameStage
        id={challenge ?? 'endless'}
        createGame={(canvas) =>
          createEndlessGame(canvas, {
            challenge: lanes ? 'lanes' : null,
            timeLimit: lanes ? 75 : null,
          })
        }
      >
        {({ hud, reset }) => (
          <EndlessOverlay
            hud={hud}
            reset={reset}
            lanes={lanes}
            highScore={state.endless.highScore}
            onFinish={(result) => {
              if (lanes) {
                recordChallenge(
                  { id: 'just-one-more-lane', name: 'Just One More Lane', mode: 'lanes' },
                  { ...result, won: result.won },
                )
              } else {
                recordEndless({ ...result, mode: 'Endless Stroad', label: 'Endless run' })
              }
            }}
          />
        )}
      </GameStage>
    </div>
  )
}
