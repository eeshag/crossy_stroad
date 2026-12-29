import { Link } from 'react-router-dom'
import RoadSign from '../components/RoadSign.jsx'
import StreetLife from '../components/StreetLife.jsx'
import { useGame } from '../context/GameContext.jsx'
import { ACHIEVEMENTS, achievementProgress, isAchievementUnlocked } from '../data/achievements.js'
import { sfx } from '../lib/audio.js'

/** One road sign for each achievement, on the grass beside a road. */
export default function Achievements() {
  const { state } = useGame()
  const earned = ACHIEVEMENTS.filter((achievement) => isAchievementUnlocked(state, achievement)).length

  return (
    <div className="signs">
      <header className="daily-sign">
        <h1>Achievements</h1>
        <p>
          {earned === ACHIEVEMENTS.length
            ? 'Every sign is up. Drivers have not noticed.'
            : `${earned} of ${ACHIEVEMENTS.length} signs are up. The town had no money for sidewalks.`}
        </p>
      </header>

      <ul className="sign-row">
        {ACHIEVEMENTS.map((achievement) => {
          const { id, name, description, sign, icon, goal, unit, to } = achievement
          const done = isAchievementUnlocked(state, achievement)
          const progress = achievementProgress(state, achievement)
          return (
            <li key={id}>
              <Link to={to} className={done ? 'sign-post is-up' : 'sign-post'} onClick={() => sfx.click()}>
                <RoadSign sign={sign} icon={icon} earned={done} />
                <span className="sign-board">
                  <strong>{name}</strong>
                  <span>{description}</span>
                  <em>{done ? 'Done' : goal === 1 ? 'Not yet' : `${progress.toLocaleString()} of ${goal.toLocaleString()}${unit ? ` ${unit}` : ''}`}</em>
                  <i style={{ width: `${done ? 100 : (progress / goal) * 100}%` }} />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="station-street">
        <div className="road-strip" />
        <StreetLife />
      </div>
    </div>
  )
}
