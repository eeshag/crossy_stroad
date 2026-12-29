import { Link } from 'react-router-dom'
import { sfx } from '../lib/audio.js'

const MODES = [
  {
    to: '/play',
    title: 'Endless Stroad',
    kicker: 'Highest priority arcade',
    text: 'Move with WASD, arrows, or swipes. Score comes from forward progress. Traffic speeds up, lanes multiply, and sidewalks vanish.',
  },
  {
    to: '/play/errands',
    title: 'Errand Run',
    kicker: 'New: city grid',
    text: 'Walk any direction through endless blocks and four-way intersections. Finish errands before the clock runs out. Each one is farther away.',
  },
  {
    to: '/somewhere',
    title: 'Get Somewhere',
    kicker: 'Destination runs',
    text: 'Start at home, reach the store, school, clinic, or bus. Compare the straight-line distance with the walk the street network actually allows.',
  },
  {
    to: '/challenges',
    title: 'Daily Challenges',
    kicker: 'Rotating objectives',
    text: 'One featured challenge each day, plus a full board of timed runs with completion tracking.',
  },
]

export default function Modes() {
  return (
    <div className="page">
      <p className="eyebrow">Choose a route</p>
      <h1>Game Modes</h1>
      <p className="lede">Four ways to lose a fight with a curb cut that never got built.</p>
      <div className="mode-grid stacked">
        {MODES.map((mode) => (
          <Link key={mode.to} to={mode.to} className="mode-card large" onClick={() => sfx.click()}>
            <p className="eyebrow">{mode.kicker}</p>
            <h2>{mode.title}</h2>
            <p>{mode.text}</p>
            <span className="btn btn-primary">Play</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
