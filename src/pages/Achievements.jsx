import { ACHIEVEMENTS, achievementProgress, isAchievementUnlocked } from '../data/achievements.js'
import { useGame } from '../context/GameContext.jsx'

export default function Achievements() {
  const { state } = useGame()

  return (
    <div className="page">
      <p className="eyebrow">Local unlocks</p>
      <h1>Achievements</h1>
      <p className="lede">Progress stays on this device. Locked cards still show how close you are.</p>
      <div className="achieve-grid">
        {ACHIEVEMENTS.map((achievement) => {
          const progress = achievementProgress(state, achievement)
          const unlocked = isAchievementUnlocked(state, achievement)
          return (
            <article key={achievement.id} className={`achieve-card ${unlocked ? 'unlocked' : 'locked'}`}>
              <p className="eyebrow">{unlocked ? 'Unlocked' : 'Locked'}</p>
              <h2>{achievement.name}</h2>
              <p>{achievement.description}</p>
              <div className="meter">
                <span style={{ width: `${(progress / achievement.goal) * 100}%` }} />
              </div>
              <p className="meta">
                {progress} / {achievement.goal}
              </p>
            </article>
          )
        })}
      </div>
    </div>
  )
}
