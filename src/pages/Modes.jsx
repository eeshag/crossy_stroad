import { Link } from 'react-router-dom'
import busView from '../assets/modes/bus.webp'
import dailyView from '../assets/modes/daily.webp'
import endlessView from '../assets/modes/endless.webp'
import errandsView from '../assets/modes/errands.webp'
import StreetLife from '../components/StreetLife.jsx'
import { useGame } from '../context/GameContext.jsx'
import { finishedToday, getDailies } from '../data/daily.js'
import { ENDINGS } from '../data/trip.js'
import { sfx } from '../lib/audio.js'
import { useNow } from '../lib/useNow.js'

/** A four-way intersection with one game mode on each corner. */
export default function Modes() {
  const { state } = useGame()
  const now = useNow()
  const dailies = getDailies(now)
  const done = finishedToday(state, now)
  const endings = Object.keys(ENDINGS)
  const found = endings.filter((id) => state.trip.endings[id]).length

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
      to: '/bus',
      look: 'bus',
      view: busView,
      name: 'Take the Bus',
      text: 'You have a job interview at 9:00 and no car. Pick your way there.',
      record: `Endings found: ${found} of ${endings.length}`,
    },
    {
      to: '/challenges',
      look: 'daily',
      view: dailyView,
      name: 'Daily Challenge',
      text: `One for each game. Today: ${dailies.map(({ name }) => name).join(', ')}.`,
      record: `Finished today: ${dailies.filter(({ mode }) => done[mode]).length} of ${dailies.length}`,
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
      <Link to="/race" className="race-sign" onClick={() => sfx.click()}>
        <strong>Race your friends</strong>
        <span>Send them a link. Endless Stroad or Errand Run.</span>
      </Link>
    </div>
  )
}
