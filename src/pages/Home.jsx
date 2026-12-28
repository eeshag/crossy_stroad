import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { Flag, MapPinned, Timer, Trophy } from 'lucide-react'
import { getDailyChallenge } from '../data/challenges.js'
import { useGame } from '../context/GameContext.jsx'
import { sfx } from '../lib/audio.js'
import { todayKey } from '../lib/storage.js'

const HeroScene = lazy(() => import('../components/HeroScene.jsx'))

export default function Home() {
  const { state } = useGame()
  const daily = getDailyChallenge()
  const dailyDone = state.challenges.completions[todayKey()]?.completed

  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Arcade suburbia</p>
          <h1>CROSSY STROAD</h1>
          <p className="tagline">One pedestrian. Infinite traffic. Absolutely no sidewalks.</p>
          <p className="lede">
            Walk a city built for cars. Cross stroads, cut through parking lots, and hunt for the sidewalk that should have been there.
          </p>
          <div className="hero-actions">
            <Link to="/play" className="btn btn-primary" onClick={() => sfx.click()}>
              PLAY NOW
            </Link>
            <Link to="/modes" className="btn btn-ghost" onClick={() => sfx.click()}>
              Game Modes
            </Link>
          </div>
        </div>
        <div className="hero-art">
          <Suspense fallback={<div className="hero-canvas" />}>
            <HeroScene />
          </Suspense>
        </div>
      </section>

      <section className="stat-strip">
        <article>
          <Trophy size={18} />
          <span>Personal best</span>
          <strong>{state.endless.highScore}</strong>
        </article>
        <article>
          <MapPinned size={18} />
          <span>Best distance</span>
          <strong>{state.endless.bestDistance} ft</strong>
        </article>
        <article>
          <Flag size={18} />
          <span>Games played</span>
          <strong>{state.stats.gamesPlayed}</strong>
        </article>
      </section>

      <section className="panel-grid">
        <article className="panel">
          <h2>The city is the obstacle</h2>
          <p>
            Crossy Stroad is a hop-and-dodge arcade game about car-centric suburbs. The joke is the street design. The skill is staying alive long enough to notice it.
          </p>
        </article>
        <article className="panel daily-panel">
          <p className="eyebrow">Daily challenge</p>
          <h2>{daily.name}</h2>
          <p>{daily.objective}</p>
          <p className="meta">{daily.difficulty} · {daily.timeLimit}s {dailyDone ? '· Completed today' : ''}</p>
          <Link to={`/challenges/${daily.id}`} className="btn btn-primary" onClick={() => sfx.click()}>
            Play daily
          </Link>
        </article>
      </section>

      <section>
        <div className="section-head">
          <h2>Game modes</h2>
          <Link to="/modes">See all</Link>
        </div>
        <div className="mode-grid">
          <Link to="/play" className="mode-card" onClick={() => sfx.click()}>
            <Timer size={20} />
            <h3>Endless Stroad</h3>
            <p>Hop forward through residential streets, six-lane asphalt, parking lots, and highway crossings.</p>
          </Link>
          <Link to="/somewhere" className="mode-card" onClick={() => sfx.click()}>
            <MapPinned size={20} />
            <h3>Get Somewhere</h3>
            <p>A 0.4-mile errand becomes a 1.2-mile walk around cul-de-sacs, fences, and missing sidewalks.</p>
          </Link>
          <Link to="/challenges" className="mode-card" onClick={() => sfx.click()}>
            <Flag size={20} />
            <h3>Daily Challenges</h3>
            <p>Timed objectives: school runs, parking lot purgatory, the last bus, and one more lane.</p>
          </Link>
        </div>
      </section>

      <section className="panel about-panel" id="about">
        <h2>About</h2>
        <p>
          Crossy Stroad is a local browser game. Scores, achievements, and settings stay on this device. There is no global server and no pretend multiplayer board — just your own stubborn attempts to walk somewhere.
        </p>
        <Link to="/concepts" className="btn btn-ghost">Read the planning concepts</Link>
      </section>
    </div>
  )
}
