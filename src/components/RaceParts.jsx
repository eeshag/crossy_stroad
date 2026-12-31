import { useState } from 'react'
import { Link } from 'react-router-dom'
import { colorHex, NAME_LENGTH, RACER_COLORS } from '../data/racers.js'
import { sfx } from '../lib/audio.js'

const PROBLEMS = {
  waking: 'Waking up the race server. It naps when nobody is racing, so this can take a minute.',
  offline: 'Could not reach the race server. Check your internet. We will keep trying.',
  dropped: 'You lost connection. Getting you back in…',
  full: 'This room is full. Eight people is already more than most sidewalks can fit.',
}
const feet = (row) => `${row * 20} ft`

/** Who is where, in the corner of the screen. */
export function RaceList({ standings }) {
  return (
    <ol className="race-list">
      {standings.map(({ id, name, color, me, row, out }) => (
        <li key={id} className={out ? 'is-out' : undefined}>
          <i style={{ background: color }} />
          <span>{me ? 'You' : name}</span>
          {out && <em>Out</em>}
          <strong>{feet(row)}</strong>
        </li>
      ))}
    </ol>
  )
}

function InviteLink() {
  const [copied, setCopied] = useState(false)
  const url = window.location.href
  const copy = async () => {
    sfx.click()
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard here, but the link is on screen and can be selected.
    }
  }
  return (
    <div className="race-invite">
      <span>{url.replace(/^https?:\/\//, '')}</span>
      <button type="button" onClick={copy}>
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  )
}

function Outfit({ me, racers, name, onName, onColor }) {
  const taken = new Map(racers.map(({ id, color }) => [color, id]))
  return (
    <section>
      <label>
        <span>Your name</span>
        <input value={name} maxLength={NAME_LENGTH} onChange={(event) => onName(event.target.value)} autoComplete="off" spellCheck="false" />
      </label>
      <div className="race-colors" role="group" aria-label="Your color">
        {RACER_COLORS.map(({ id, hex }) => {
          const owner = taken.get(id)
          return (
            <button
              key={id}
              type="button"
              aria-label={id}
              aria-pressed={owner === me}
              disabled={!me || (owner && owner !== me)}
              style={{ background: hex }}
              onClick={() => onColor(id)}
            />
          )
        })}
      </div>
    </section>
  )
}

function winnerTitle(results) {
  const winners = results.filter(({ row }) => row === results[0].row)
  if (winners.length > 1) return 'It is a tie'
  return winners[0].me ? 'You win' : `${winners[0].name} wins`
}

/** The room before a race, and the results after one. */
export function RaceBoard({ me, racers, problem, results, name, onName, onColor, onStart }) {
  const racing = racers.some((racer) => racer.racing)
  const alone = racers.length < 2
  const wins = (id) => racers.find((racer) => racer.id === id)?.wins

  let status = null
  if (problem) status = PROBLEMS[problem]
  else if (!me) status = 'Opening the room…'
  else if (racing) status = 'A race is going on. You are in the next one.'
  else if (alone) status = results ? 'Everyone else left. Send the link to get them back.' : 'Send the link to a friend. They will show up here.'

  return (
    <div className="race-board">
      <h1>{results ? winnerTitle(results) : 'Race your friends'}</h1>
      <div className="race-body">
        {results ? (
          <ol className="race-people">
            {results.map(({ id, name: who, color, me: mine, row }) => (
              <li key={id}>
                <i style={{ background: color }} />
                <span>{mine ? 'You' : who}</span>
                {wins(id) > 0 && <em>{wins(id) === 1 ? '1 win' : `${wins(id)} wins`}</em>}
                <strong>{feet(row)}</strong>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p>Same street, same cars. Whoever gets furthest wins.</p>
            <InviteLink />
            <Outfit me={me} racers={racers} name={name} onName={onName} onColor={onColor} />
          </>
        )}
        {!results && !alone && (
          <ul className="race-people">
            {racers.map(({ id, name: who, color }) => (
              <li key={id}>
                <i style={{ background: colorHex(color) }} />
                <span>{who}</span>
                {id === me && <em>You</em>}
              </li>
            ))}
          </ul>
        )}
        {results && <InviteLink />}
        {status && (
          <p className="race-status" role="status">
            {status}
          </p>
        )}
        <div className="race-actions">
          <button type="button" className="btn btn-primary" disabled={!me || alone || racing} onClick={onStart}>
            {results ? 'Race again' : 'Start race'}
          </button>
          <Link to="/modes" className="btn btn-ghost" onClick={() => sfx.click()}>
            Leave
          </Link>
        </div>
      </div>
    </div>
  )
}
