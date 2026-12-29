import { useState } from 'react'
import { Link } from 'react-router-dom'
import carSheet from '../assets/modes/cars.webp'
import walkerSheet from '../assets/modes/walker.webp'
import DailyScreen from '../components/DailyScreen.jsx'
import StreetLife from '../components/StreetLife.jsx'
import { useGame } from '../context/GameContext.jsx'
import { CHALLENGES } from '../data/challenges.js'
import { finishedToday, getDailies } from '../data/daily.js'
import { sfx } from '../lib/audio.js'
import { useNow } from '../lib/useNow.js'

// Rows of the car sheet, one for each space. The one person who walked gets a space too.
const LOT = [6, 1, 3, 5, 0, 7, 2, 4, 6, 1, 'walker', 5, 3, 0, 6, 2, 7, 1, 4, 5, 3, 6, 0]

function untilMidnight(now) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const minutes = Math.max(1, Math.ceil((midnight - now) / 60000))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`
}

/** A drive-in movie theater, showing the challenge of the day for each mode. */
export default function Challenges() {
  const { state } = useGame()
  const now = useNow()
  const dailies = getDailies(now)
  const done = finishedToday(state, now)
  const [picked, setPicked] = useState(() => (dailies.find(({ mode }) => !done[mode]) ?? dailies[0]).mode)
  const daily = dailies.find(({ mode }) => mode === picked)

  return (
    <div className="drivein">
      <div className="drivein-show">
        <header className="marquee">
          <h1>Daily Challenge</h1>
          <ul>
            {dailies.map(({ mode, modeName, name }) => (
              <li key={mode}>
                <button
                  type="button"
                  aria-pressed={mode === picked}
                  onClick={() => {
                    sfx.click()
                    setPicked(mode)
                  }}
                >
                  <span>
                    {modeName}
                    {done[mode] && <b>Finished</b>}
                  </span>
                  <strong>{name}</strong>
                </button>
              </li>
            ))}
          </ul>
          <p>
            <strong>New ones in {untilMidnight(now)}</strong>
            Everyone gets the same streets, and so does every retry.
          </p>
        </header>

        <section className="big-screen" aria-label="Now showing">
          <DailyScreen daily={daily} />
          <div className="film-card" aria-live="polite">
            <h2>{daily.name}</h2>
            <p>{daily.twist}</p>
            <p>{daily.goal}</p>
            <Link to={`/daily/${daily.mode}`} onClick={() => sfx.click()}>
              {done[daily.mode] ? 'Play again' : 'Play'}
            </Link>
          </div>
        </section>
      </div>

      <div className="drivein-row" aria-hidden="true">
        {LOT.map((car, i) =>
          car === 'walker' ? (
            <i key={i} className="is-walker" style={{ '--walker': `url(${walkerSheet})` }} />
          ) : (
            <i key={i} style={{ '--car': car, backgroundImage: `url(${carSheet})` }} />
          ),
        )}
      </div>

      <section className="daily-streets" id="side-streets">
        <h2>Side streets</h2>
        <p>Open every day.</p>
        <ul>
          {CHALLENGES.map(({ id, name, objective, note }) => {
            const best = state.challenges.best[id]
            return (
              <li key={id}>
                <Link to={`/challenges/${id}`} onClick={() => sfx.click()}>
                  <span>
                    <strong>{name}</strong>
                    {objective}
                  </span>
                  <em>{best === undefined ? note : `Best ${best}`}</em>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="station-street">
        <div className="road-strip" />
        <StreetLife />
      </div>
    </div>
  )
}
