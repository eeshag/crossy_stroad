import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createHeroScene } from '../game/hero.js'
import { sfx } from '../lib/audio.js'
import GameCanvas from './GameCanvas.jsx'

/** stores: [{ to, look, color, name, note }], one for each shop in the mall. */
export default function HeroScene({ stores }) {
  const navigate = useNavigate()
  const [signs, setSigns] = useState(null)
  const [news, setNews] = useState(null)
  const latest = useRef({ stores, navigate })

  useEffect(() => {
    latest.current = { stores, navigate }
  })

  const create = useCallback(
    (canvas) =>
      createHeroScene(canvas, {
        stores: latest.current.stores.map((store) => store.color),
        onLayout: setSigns,
        onEnter: (i) => latest.current.navigate(latest.current.stores[i].to),
        onHit: setNews,
        onReady: () => setNews(null),
      }),
    [],
  )

  return (
    <>
      <GameCanvas create={create} id="hero" className="mall-canvas" label="A strip mall across four lanes of traffic. Each store is a game mode." />
      <nav className={`mall-signs ${signs ? 'is-placed' : ''}`} aria-label="Game modes">
        {stores.map(({ to, look, name, note }, i) => {
          const sign = signs?.[i]
          return (
            <Link
              key={to}
              to={to}
              className={`mall-sign sign-${look}`}
              onClick={() => sfx.click()}
              style={
                sign && {
                  left: sign.left,
                  top: sign.top,
                  width: sign.width,
                  height: sign.height,
                  fontSize: sign.width / 10,
                  transform: `matrix(1, ${sign.slope}, 0, 1, 0, 0)`,
                }
              }
            >
              <strong>{name}</strong>
              <span>{note}</span>
            </Link>
          )
        })}
      </nav>
      <div className="mall-caption" aria-live="polite">
        {news ? (
          <p className="headline">
            <span>The Suburban Times</span>
            <strong>{news}</strong>
          </p>
        ) : (
          <p className="mall-hint">
            <span className="for-keys">Arrow keys to cross. Walk into a store to play, or click its sign.</span>
            <span className="for-touch">Tap a store sign to play, or tap the street to walk there.</span>
          </p>
        )}
      </div>
    </>
  )
}
