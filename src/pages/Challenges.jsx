import { Link } from 'react-router-dom'
import { CHALLENGES, getDailyChallenge } from '../data/challenges.js'
import { useGame } from '../context/GameContext.jsx'
import { sfx } from '../lib/audio.js'
import { todayKey } from '../lib/storage.js'

export default function Challenges() {
  const { state } = useGame()
  const daily = getDailyChallenge()
  const today = state.challenges.completions[todayKey()]

  return (
    <div className="page">
      <p className="eyebrow">Rotating objectives</p>
      <h1>Challenges</h1>
      <article className="panel daily-panel">
        <p className="eyebrow">Today</p>
        <h2>{daily.name}</h2>
        <p>{daily.objective}</p>
        <p className="meta">
          {daily.difficulty} · {daily.timeLimit}s · {today?.completed ? `Cleared for ${today.score}` : 'Not completed'}
        </p>
        <Link to={`/challenges/${daily.id}`} className="btn btn-primary" onClick={() => sfx.click()}>
          Play today's challenge
        </Link>
      </article>
      <div className="scenario-list">
        {CHALLENGES.map((challenge) => (
          <article key={challenge.id} className="scenario-card">
            <p className="eyebrow">{challenge.special ? 'Special' : challenge.difficulty}</p>
            <h2>{challenge.name}</h2>
            <p>{challenge.objective}</p>
            <p className="meta">
              Best {state.challenges.best[challenge.id] ?? 0}
              {challenge.timeLimit ? ` · ${challenge.timeLimit}s` : ''}
            </p>
            <Link to={`/challenges/${challenge.id}`} className="btn btn-primary" onClick={() => sfx.click()}>
              Play
            </Link>
          </article>
        ))}
      </div>
    </div>
  )
}
