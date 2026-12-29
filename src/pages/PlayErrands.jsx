import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import { DailyGoal, DailyIntro, DailyWon } from '../components/DailyParts.jsx'
import GameStage from '../components/GameStage.jsx'
import { pickGameOver } from '../data/gameOver.js'
import { useGame } from '../context/GameContext.jsx'
import { createErrandGame } from '../game/errands.js'
import { sfx } from '../lib/audio.js'

function ErrandOverlay({ hud, reset, best, daily, onFinish }) {
  const recorded = useRef(false)

  useEffect(() => {
    if (hud?.gameOver && !recorded.current) {
      recorded.current = true
      onFinish(hud)
    }
    if (hud && !hud.gameOver) recorded.current = false
  }, [hud, onFinish])

  if (!hud) return null
  const restart = () => {
    sfx.click()
    reset()
  }
  const ending = hud.gameOver ? pickGameOver(hud.cause) : null

  return (
    <>
      <div className="game-hud">
        <div className={hud.started && hud.timeLeft < 8 ? 'is-urgent' : ''}>
          <span>Time</span>
          <strong>{Math.ceil(hud.timeLeft)}s</strong>
        </div>
        {daily ? (
          <DailyGoal progress={hud.progress} />
        ) : (
          <>
            <div>
              <span>Errands</span>
              <strong>{hud.score}</strong>
            </div>
            <div>
              <span>Best</span>
              <strong>{best}</strong>
            </div>
          </>
        )}
      </div>

      {!hud.gameOver && (
        <div className="errand-chip">
          <ArrowUp size={34} strokeWidth={3.5} style={{ transform: `rotate(${hud.goal.angle}deg)` }} />
          <div>
            <strong>{hud.errand.item}</strong>
            <span>
              {hud.goal.feet} ft to {hud.errand.place}
            </span>
          </div>
        </div>
      )}

      {hud.signal && (
        <div className={`signal-chip is-low is-${hud.signal.state}`} role="status">
          {hud.signal.state === 'idle' && 'Bump the yellow box on the corner to ask for a walk signal'}
          {hud.signal.state === 'wait' && 'WAIT'}
          {hud.signal.state === 'walk' && `WALK ${hud.signal.seconds}`}
        </div>
      )}

      {daily && !hud.started && <DailyIntro daily={daily} />}
      {!daily && !hud.started && !hud.gameOver && (
        <div className="game-banner is-low">
          <p>Follow the arrow. Cross on white, wait on orange. Turning cars will not wait for you.</p>
        </div>
      )}

      {daily && hud.won && <DailyWon daily={daily} detail={`${daily.goal} You walked ${hud.distance} feet for it.`} onAgain={restart} />}
      {hud.gameOver && !(daily && hud.won) && (
        <div className="game-over-card">
          <p className="eyebrow">{ending.title}</p>
          <h2>{ending.message}</h2>
          <p>
            {daily ? `${daily.name}: ${daily.goal}` : `${hud.score} ${hud.score === 1 ? 'errand' : 'errands'} · ${hud.distance} ft walked`}
          </p>
          <div className="headline">
            <span>The Suburban Times</span>
            <strong>{hud.headline}</strong>
          </div>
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

export default function PlayErrands({ daily = null }) {
  const { state, recordErrands, recordDaily } = useGame()
  const finish = daily ? (result) => recordDaily(daily, result) : recordErrands

  return (
    <div className="play-page">
      <GameStage id={daily?.id ?? 'errands'} createGame={(canvas) => createErrandGame(canvas, { rules: daily?.rules, seed: daily?.seed })}>
        {({ hud, reset }) => <ErrandOverlay hud={hud} reset={reset} best={state.errands.best} daily={daily} onFinish={finish} />}
      </GameStage>
    </div>
  )
}
