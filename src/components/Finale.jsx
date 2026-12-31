import { useState } from 'react'
import { Link } from 'react-router-dom'
import { colorHex } from '../data/racers.js'
import { createFinale } from '../game/finale.js'
import { sfx } from '../lib/audio.js'
import GameCanvas from './GameCanvas.jsx'

const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0])

function declared(winners, me) {
  const names = winners.map(({ id, name }) => (id === me ? 'You' : name))
  if (names.length > 1) return `${listed(names)} tie`
  return names[0] === 'You' ? 'You win it all' : `${names[0]} wins it all`
}

/** Plays every round back, then says who won the most of them. */
export default function Finale({ finale, me, isHost, host, onAgain }) {
  const { standings, history } = finale
  const [shown, setShown] = useState(0)
  const [done, setDone] = useState(false)
  // In no particular order, so nothing gives the winner away early.
  const [racers] = useState(() => [...standings].sort((a, b) => (a.id < b.id ? -1 : 1)).map((racer) => ({ ...racer, color: colorHex(racer.color) })))
  const most = standings[0].wins
  const list = done ? [...racers].sort((a, b) => b.wins - a.wins) : racers
  const soFar = (id) => history.slice(0, shown).filter((winners) => winners.includes(id)).length
  const winners = list.filter(({ wins }) => wins === most)

  let title = 'Final results'
  if (done) title = declared(winners, me)
  else if (shown) title = `Round ${shown} of ${history.length}`

  return (
    <>
      <div className="game-stage">
        <GameCanvas
          id="finale"
          className="game-canvas"
          label="Every win adds a car to the winner's stack"
          create={(canvas) => createFinale(canvas, { racers, history, onRound: setShown, onDone: () => setDone(true) })}
        />
      </div>
      <div className="race-board finale-board">
        <h1 role="status">{title}</h1>
        <div className="race-body">
          <ol className={`race-people ${list.length > 4 ? 'is-many' : ''}`}>
            {list.map(({ id, name, color, wins }) => (
              <li key={id} className={done && wins === most ? 'is-winner' : undefined}>
                <i style={{ background: color }} />
                <span>{id === me ? 'You' : name}</span>
                <strong>{soFar(id)}</strong>
                <em>{soFar(id) === 1 ? 'win' : 'wins'}</em>
              </li>
            ))}
          </ol>
          {done && (
            <>
              <p>
                {most === 1 ? 'The prize is a car' : `The prize is ${most} cars`} and nowhere to park {most === 1 ? 'it' : 'them'}.
              </p>
              {!isHost && host && <p>{host.name} can start a new game.</p>}
              <div className="race-actions">
                {isHost && (
                  <button type="button" className="btn btn-primary" onClick={onAgain}>
                    New game
                  </button>
                )}
                <Link to="/modes" className="btn btn-ghost" onClick={() => sfx.click()}>
                  Leave
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
