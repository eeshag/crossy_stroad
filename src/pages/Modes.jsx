import { Link } from 'react-router-dom'
import dailyView from '../assets/modes/daily.webp'
import endlessView from '../assets/modes/endless.webp'
import errandsView from '../assets/modes/errands.webp'
import somewhereView from '../assets/modes/somewhere.webp'
import StreetLife from '../components/StreetLife.jsx'
import { useGame } from '../context/GameContext.jsx'
import { getDailyChallenge } from '../data/challenges.js'
import { SCENARIOS } from '../data/scenarios.js'
import { sfx } from '../lib/audio.js'
import { todayKey } from '../lib/storage.js'

/** A four-way intersection with one game mode on each corner. */
export default function Modes() {
  const { state } = useGame()
  const daily = getDailyChallenge()
  const dailyDone = state.challenges.completions[todayKey()]?.completed
  const routes = SCENARIOS.filter(({ id }) => state.getSomewhere.completed[id]?.completed).length

  const corners = [
    {
      to: '/play',
      look: 'endless',
      view: endlessView,
      name: 'Endless Stroad',
      text: 'Keep going north. The roads get wider and the trucks get bigger.',
      record: `High score: ${state.endless.highScore}`,
    },
    {
      to: '/play/errands',
      look: 'errand',
      view: errandsView,
      name: 'Errand Run',
      text: 'Cross eight lanes and a parking lot to buy one thing. Then do it again, farther away.',
      record: `Most errands: ${state.errands.best}`,
    },
    {
      to: '/somewhere',
      look: 'somewhere',
      view: somewhereView,
      name: 'Get Somewhere',
      text: 'The store is right there. The way to the store is not.',
      record: `Routes finished: ${routes} of ${SCENARIOS.length}`,
    },
    {
      to: '/challenges',
      look: 'daily',
      view: dailyView,
      name: 'Daily Challenge',
      text: `Today: ${daily.name}. You get ${daily.timeLimit} seconds.`,
      record: dailyDone ? 'Finished today' : 'Not finished today',
    },
  ]

  return (
    <div className="junction">
      <h1 className="junction-sign">Pick a corner</h1>
      <StreetLife />
      {corners.map(({ to, look, view, name, text, record }) => (
        <Link key={to} to={to} className={`corner corner-${look}`} onClick={() => sfx.click()}>
          <img src={view} alt="" />
          <span className="corner-board">
            <strong className="corner-name">{name}</strong>
            <span>{text}</span>
            <em>{record}</em>
          </span>
        </Link>
      ))}
    </div>
  )
}
