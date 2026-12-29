import { Link } from 'react-router-dom'
import carSheet from '../assets/modes/cars.webp'
import StreetLife from '../components/StreetLife.jsx'
import { useGame } from '../context/GameContext.jsx'
import { ACHIEVEMENTS, isAchievementUnlocked } from '../data/achievements.js'
import { CHALLENGES } from '../data/challenges.js'
import { finishedToday, getDailies } from '../data/daily.js'
import { ENDINGS } from '../data/trip.js'
import { sfx } from '../lib/audio.js'
import { useNow } from '../lib/useNow.js'

// These modes save the same label every time, so their own name says more.
const NAMED_BY_MODE = ['Endless Stroad', 'Errand Run', 'Take the Bus']

/** Letters that jump, counted from the start of "for walking." */
function Jumpy({ text, from }) {
  return [...text].map((letter, i) => (
    <i key={i} style={{ '--i': from + i }}>
      {letter}
    </i>
  ))
}

/** The page title, painted on a road. A pickup only bothers the walking lane. */
function RoadTitle() {
  return (
    <h1 className="road-title" aria-label="Thank you for walking. Next time, please drive.">
      <span className="road-lane" aria-hidden="true">
        <span>
          <Jumpy text="Thank you " from={-10} />
        </span>
        <span className="road-dodge">
          <Jumpy text="for walking." from={0} />
          <b style={{ backgroundImage: `url(${carSheet})` }} />
        </span>
      </span>
      <span className="road-lane" aria-hidden="true">
        <span>Next time, </span>
        <span>please drive.</span>
      </span>
    </h1>
  )
}

/** Best scores on a gas station sign, recent runs and totals on a receipt. */
export default function Leaderboard() {
  const { state } = useGame()
  const { stats, challenges } = state
  const unlocked = ACHIEVEMENTS.filter((achievement) => isAchievementUnlocked(state, achievement)).length
  const endings = Object.keys(ENDINGS)
  const found = endings.filter((id) => state.trip.endings[id]).length
  const now = useNow()
  const dailies = getDailies(now)
  const done = finishedToday(state, now)
  const cleared = CHALLENGES.filter(({ id }) => challenges.best[id] !== undefined).length

  const prices = [
    { to: '/play', name: 'Endless Stroad', unit: 'High score', value: state.endless.highScore },
    { to: '/play/errands', name: 'Errand Run', unit: 'Most errands', value: state.errands.best },
    { to: '/bus', name: 'Take the Bus', unit: 'Endings found', value: `${found}/${endings.length}` },
    { to: '/challenges', name: 'Daily Challenge', unit: 'Finished today', value: `${dailies.filter(({ mode }) => done[mode]).length}/${dailies.length}` },
    { to: '/challenges#side-streets', name: 'Side Streets', unit: 'Streets crossed', value: `${cleared}/${CHALLENGES.length}` },
    { to: '/achievements', name: 'Achievements', unit: 'See all', value: `${unlocked}/${ACHIEVEMENTS.length}` },
  ]

  const totals = [
    ['Games played', stats.gamesPlayed.toLocaleString()],
    ['Missing sidewalks', stats.sidewalkGaps.toLocaleString()],
  ]

  return (
    <div className="station">
      <RoadTitle />
      <div className="station-lot">
        <section className="pylon">
          <h2>Your scores</h2>
          <ul>
            {prices.map(({ to, name, unit, value }) => (
              <li key={to}>
                <Link to={to} onClick={() => sfx.click()}>
                  <span>
                    <strong>{name}</strong>
                    {unit}
                  </span>
                  <b>{value}</b>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="receipt">
          <p className="receipt-shop">Crossy Stroad</p>
          <h2>Recent runs</h2>
          <div className="receipt-part">
            {stats.recentScores.length === 0 ? (
              <p>
                You have not played yet. <Link to="/modes">Pick a game</Link>
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Game</th>
                    <th>Walked</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.recentScores.slice(0, 6).map((run) => (
                    <tr key={`${run.date}-${run.label}`}>
                      <td>{NAMED_BY_MODE.includes(run.mode) ? run.mode : run.label}</td>
                      <td>{run.distance.toLocaleString()} ft</td>
                      <td>{run.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <h2>All time</h2>
          <dl className="receipt-part receipt-lines">
            {totals.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="receipt-total">
            Total walked <strong>{stats.totalDistance.toLocaleString()} ft</strong>
          </p>
        </section>
      </div>

      <div className="station-street">
        <div className="road-strip" />
        <StreetLife />
      </div>
    </div>
  )
}
