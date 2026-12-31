import { Link, useLocation } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { sfx } from '../lib/audio.js'
import { useGame } from '../context/GameContext.jsx'
import Logo from './Logo.jsx'

// Each link stays lit on every page that belongs to it.
const LINKS = [
  { to: '/modes', label: 'Play', covers: ['/modes', '/play', '/race', '/bus', '/daily', '/challenges'] },
  { to: '/leaderboard', label: 'Scores', covers: ['/leaderboard', '/achievements'] },
  { to: '/concepts', label: 'Concepts', covers: ['/concepts'] },
]

export default function Nav({ compact = false }) {
  const { state, setAudio } = useGame()
  const { pathname } = useLocation()
  const audio = state.settings.audio

  return (
    <header className={`site-nav ${compact ? 'compact' : ''}`}>
      <Link to="/" className="brand" aria-label="Crossy Stroad home" onClick={() => sfx.click()}>
        <Logo />
        <span className="brand-name">CROSSY STROAD</span>
      </Link>
      <nav className="nav-links" aria-label="Main">
        {LINKS.map(({ to, label, covers }) => (
          <Link
            key={to}
            to={to}
            className={covers.some((path) => pathname.startsWith(path)) ? 'active' : undefined}
            aria-current={pathname === to ? 'page' : undefined}
            onClick={() => sfx.click()}
          >
            {label}
          </Link>
        ))}
        <button
          type="button"
          className="sound-btn"
          aria-label={audio ? 'Mute audio' : 'Enable audio'}
          onClick={() => {
            setAudio(!audio)
            if (!audio) sfx.click()
          }}
        >
          {audio ? <Volume2 size={20} /> : <VolumeX size={20} />}
        </button>
      </nav>
    </header>
  )
}
