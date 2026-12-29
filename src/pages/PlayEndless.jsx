import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { DailyGoal, DailyIntro, DailyWon } from '../components/DailyParts.jsx'
import GameStage from '../components/GameStage.jsx'
import { pickGameOver } from '../data/gameOver.js'
import { useGame } from '../context/GameContext.jsx'
import { createEndlessGame } from '../game/endless.js'
import { sfx } from '../lib/audio.js'

function EndlessOverlay({ hud, reset, lanes, daily, highScore, onFinish }) {
  const recorded = useRef(false)

  useEffect(() => {
    if (hud?.gameOver && !recorded.current) {
      recorded.current = true
      onFinish(hud)
    }
    if (hud && !hud.gameOver) recorded.current = false
  }, [hud, onFinish])

  const timed = daily?.rules.time
  const restart = () => {
    sfx.click()
    recorded.current = false
    reset()
  }
  const ending = hud?.gameOver ? pickGameOver(hud.cause) : null

  return (
    <>
      <div className="game-hud">
        {daily ? (
          <DailyGoal progress={hud?.progress} />
        ) : (
          <>
            <div>
              <span>{lanes ? 'Lanes' : 'Score'}</span>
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
          </>
        )}
        {timed && (
          <div>
            <span>Time</span>
            <strong>{Math.ceil(hud?.timeLeft ?? timed)}s</strong>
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

      {daily && !hud?.started && <DailyIntro daily={daily} />}
      {!daily && !hud?.started && !hud?.gameOver && (
        <div className="game-banner">
          <p>{lanes ? 'Every highway has ten lanes. There is one sidewalk before the next one.' : 'Press W, ↑, or tap to start hopping. Do not stand still for long.'}</p>
        </div>
      )}

      {daily && hud?.won && <DailyWon daily={daily} detail={`${daily.goal} You did it in ${hud.distance} feet.`} onAgain={restart} />}
      {hud?.gameOver && !(daily && hud.won) && (
        <div className="game-over-card">
          <p className="eyebrow">{ending.title}</p>
          <h2>{ending.message}</h2>
          <p>
            {daily && `${daily.name}: ${daily.goal}`}
            {lanes && `${hud.score} ${hud.score === 1 ? 'lane' : 'lanes'} and ${hud.roads} whole ${hud.roads === 1 ? 'highway' : 'highways'} crossed. They are adding more.`}
            {!daily && !lanes && `Score ${hud.score} · ${hud.distance} ft`}
          </p>
          {hud.headline && (
            <div className="headline">
              <span>The Suburban Times</span>
              <strong>{hud.headline}</strong>
            </div>
          )}
          <p className="explain">
            <strong>{ending.concept}.</strong> {ending.explanation}
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={restart}
            >
              Retry
            </button>
            <Link to={daily ? '/challenges' : '/modes'} className="btn btn-ghost">
              {daily ? "Today's challenges" : 'Modes'}
            </Link>
          </div>
        </div>
      )}
    </>
  )
}

export default function PlayEndless({ challenge = null, daily = null }) {
  const { state, recordEndless, recordChallenge, recordDaily } = useGame()
  const lanes = challenge === 'lanes'

  return (
    <div className="play-page">
      <GameStage
        id={daily?.id ?? challenge ?? 'endless'}
        createGame={(canvas) =>
          createEndlessGame(canvas, {
            challenge: lanes ? 'lanes' : null,
            timeLimit: daily?.rules.time ?? null,
            rules: daily?.rules,
            seed: daily?.seed,
          })
        }
      >
        {({ hud, reset }) => (
          <EndlessOverlay
            hud={hud}
            reset={reset}
            lanes={lanes}
            daily={daily}
            highScore={lanes ? (state.challenges.best['just-one-more-lane'] ?? 0) : state.endless.highScore}
            onFinish={(result) => {
              if (daily) {
                recordDaily(daily, result)
              } else if (lanes) {
                recordChallenge(
                  { id: 'just-one-more-lane', name: 'Just One More Lane', mode: 'lanes' },
                  // Getting across one whole highway counts as finishing.
                  { ...result, won: result.roads > 0 },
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
