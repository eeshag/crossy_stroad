import { Link } from 'react-router-dom'
import { ACHIEVEMENTS, isAchievementUnlocked } from '../data/achievements.js'
import { useGame } from '../context/GameContext.jsx'

export default function Leaderboard() {
  const { state } = useGame()
  const unlocked = ACHIEVEMENTS.filter((achievement) => isAchievementUnlocked(state, achievement)).length

  return (
    <div className="page">
      <p className="eyebrow">This device only</p>
      <h1>Personal scores</h1>
      <p className="lede">A local board for your runs. Nothing here is uploaded, ranked globally, or shared.</p>
      <section className="stat-strip">
        <article>
          <span>Personal best</span>
          <strong>{state.endless.highScore}</strong>
        </article>
        <article>
          <span>Games played</span>
          <strong>{state.stats.gamesPlayed}</strong>
        </article>
        <article>
          <span>Total distance</span>
          <strong>{state.stats.totalDistance} ft</strong>
        </article>
        <article>
          <span>Achievements</span>
          <strong>
            {unlocked}/{ACHIEVEMENTS.length}
          </strong>
          <Link to="/achievements" className="stat-link">
            See all achievements
          </Link>
        </article>
      </section>

      <section className="panel">
        <h2>Recent scores</h2>
        {state.stats.recentScores.length === 0 ? (
          <p>No runs yet. The stroad is waiting.</p>
        ) : (
          <table className="score-table">
            <thead>
              <tr>
                <th>Mode</th>
                <th>Run</th>
                <th>Score</th>
                <th>Distance</th>
              </tr>
            </thead>
            <tbody>
              {state.stats.recentScores.map((entry) => (
                <tr key={`${entry.date}-${entry.label}`}>
                  <td>{entry.mode}</td>
                  <td>{entry.label}</td>
                  <td>{entry.score}</td>
                  <td>{entry.distance} ft</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="panel">
        <h2>Challenge scores</h2>
        <ul className="plain-list">
          {Object.keys(state.challenges.best).length === 0 && <li>No challenge clears yet.</li>}
          {Object.entries(state.challenges.best).map(([id, score]) => (
            <li key={id}>
              {id}: {score}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
