import { Link } from 'react-router-dom'
import { SCENARIOS } from '../data/scenarios.js'
import { useGame } from '../context/GameContext.jsx'
import { sfx } from '../lib/audio.js'

export default function GetSomewhere() {
  const { state } = useGame()

  return (
    <div className="page">
      <p className="eyebrow">Destination mode</p>
      <h1>Get Somewhere</h1>
      <p className="lede">
        Each run gives you a start, a destination, a crow-flies distance, and the longer walk the suburb actually requires.
      </p>
      <div className="scenario-list">
        {SCENARIOS.map((scenario, index) => {
          const done = state.getSomewhere.completed[scenario.id]
          const locked = index > 0 && !state.getSomewhere.completed[SCENARIOS[index - 1].id]?.completed && !scenario.utopia
          return (
            <article key={scenario.id} className={`scenario-card ${locked ? 'locked' : ''}`}>
              <p className="eyebrow">{scenario.difficulty}</p>
              <h2>{scenario.name}</h2>
              <p>{scenario.blurb}</p>
              <ul>
                <li>Start: {scenario.start}</li>
                <li>Destination: {scenario.destination}</li>
                <li>Straight-line: {scenario.straightMiles} miles</li>
                <li>Actual walking: {scenario.walkMiles} miles</li>
                <li>Time limit: {scenario.timeLimit}s</li>
              </ul>
              {done && <p className="meta">Best score {done.bestScore}</p>}
              {locked ? (
                <p className="meta">Finish the previous route to unlock.</p>
              ) : (
                <Link to={`/somewhere/${scenario.id}`} className="btn btn-primary" onClick={() => sfx.click()}>
                  Start route
                </Link>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
