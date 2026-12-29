import { Link } from 'react-router-dom'
import { useGame } from '../context/GameContext.jsx'
import { DAILY_MODES, finishedToday, GOAL_NAMES } from '../data/daily.js'
import { sfx } from '../lib/audio.js'

/** Progress box for the top of the screen, like "Highways 1/2". */
export function DailyGoal({ progress }) {
  if (!progress) return null
  return (
    <div>
      <span>{GOAL_NAMES[progress.kind]}</span>
      <strong>
        {progress.done}/{progress.count}
      </strong>
    </div>
  )
}

/** What is different today, shown before you start moving. */
export function DailyIntro({ daily }) {
  return (
    <div className="daily-intro">
      <h1>{daily.name}</h1>
      <p>{daily.twist}</p>
      <p>
        <strong>{daily.goal}</strong>
      </p>
    </div>
  )
}

/** "2 more today" or "That is all three", once this mode is finished. */
export function DailyLeft({ mode }) {
  const { state } = useGame()
  const done = { ...finishedToday(state), [mode]: true }
  const left = DAILY_MODES.filter((item) => !done[item.mode])
  if (!left.length) return 'That is all three for today. New ones come at midnight.'
  return `Still open today: ${left.map(({ name }) => name).join(' and ')}.`
}

export function DailyWon({ daily, detail, onAgain }) {
  return (
    <div className="game-over-card">
      <p className="eyebrow">Daily challenge finished</p>
      <h2>{daily.name}</h2>
      <p>{detail}</p>
      <p className="explain">
        <DailyLeft mode={daily.mode} />
      </p>
      <div className="hero-actions">
        <Link to="/challenges" className="btn btn-primary" onClick={() => sfx.click()}>
          Today's challenges
        </Link>
        <button type="button" className="btn btn-ghost" onClick={onAgain}>
          Play again
        </button>
      </div>
    </div>
  )
}
