import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Map, Menu, Trophy, Volume2, VolumeX, X } from 'lucide-react'
import { sfx } from '../lib/audio.js'
import { useGame } from '../context/GameContext.jsx'

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/play', label: 'Play' },
  { to: '/modes', label: 'Modes' },
  { to: '/challenges', label: 'Challenges' },
  { to: '/achievements', label: 'Achievements' },
  { to: '/leaderboard', label: 'Scores' },
  { to: '/concepts', label: 'Concepts' },
]

export default function Nav({ compact = false }) {
  const { state, setAudio } = useGame()
  const [open, setOpen] = useState(false)
  const audio = state.settings.audio

  return (
    <header className={`site-nav ${compact ? 'compact' : ''}`}>
      <NavLink to="/" className="brand" onClick={() => sfx.click()}>
        <span className="brand-mark">CS</span>
        <span>CROSSY STROAD</span>
      </NavLink>
      <nav className={`nav-links ${open ? 'open' : ''}`}>
        {LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            onClick={() => {
              sfx.click()
              setOpen(false)
            }}
          >
            {link.label}
          </NavLink>
        ))}
      </nav>
      <div className="nav-actions">
        <button
          type="button"
          className="icon-btn"
          aria-label={audio ? 'Mute audio' : 'Enable audio'}
          onClick={() => {
            setAudio(!audio)
            if (!audio) sfx.click()
          }}
        >
          {audio ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
        <NavLink to="/concepts" className="icon-btn hide-mobile" aria-label="Urban planning concepts">
          <Map size={18} />
        </NavLink>
        <NavLink to="/achievements" className="icon-btn hide-mobile" aria-label="Achievements">
          <Trophy size={18} />
        </NavLink>
        <button type="button" className="icon-btn show-mobile" aria-label="Menu" onClick={() => setOpen((v) => !v)}>
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>
    </header>
  )
}
