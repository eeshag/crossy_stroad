import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import { colorHex, NAME_LENGTH, RACE_ERRANDS, RACER_COLORS, RACES } from '../data/racers.js'
import { clockText as storyTime, earlyText } from '../data/trip.js'
import { sfx } from '../lib/audio.js'

const PROBLEMS = {
  waking: 'Waking up the race server. It naps when nobody is racing, so this can take a minute.',
  offline: 'Could not reach the race server. Check your internet. We will keep trying.',
  elsewhere: 'You opened this room in another tab, so you are racing from there.',
  dropped: 'You lost connection. Getting you back in…',
  full: 'This room is full. Eight people is already more than most sidewalks can fit.',
}
const winText = (wins) => (wins === 1 ? '1 win' : `${wins} wins`)
const clockText = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

/** How someone did: how far they got, their errands, or their time to spare. */
function scoreText({ row, done, at, finished, spare, clock }, final) {
  if (spare !== undefined) return finished ? earlyText(spare) : final ? 'No show' : storyTime(clock)
  if (done === undefined) return `${row * 20} ft`
  return final && finished ? clockText(at) : `${done}/${RACE_ERRANDS}`
}

/** Who is where, in the corner of the screen. */
export function RaceList({ standings }) {
  return (
    <ol className={`race-list ${standings.length > 4 ? 'is-many' : ''}`}>
      {standings.map((racer) => {
        const { id, name, color, me, out, finished } = racer
        return (
          <li key={id} className={out && !finished ? 'is-out' : undefined}>
            <i style={{ background: color }} />
            <span className={me ? 'is-me' : undefined}>{me ? 'You' : name}</span>
            {out && !(finished && racer.spare !== undefined) && <em>{finished ? 'Done' : 'Out'}</em>}
            <strong>{scoreText(racer)}</strong>
          </li>
        )
      })}
    </ol>
  )
}

/** Where to go next, and whatever is in the way of that. */
export function ErrandRaceNotes({ hud, leader }) {
  const { gameOver, won, down, signal, errand, goal, left, standings, started } = hud
  const first = standings.find(({ finished }) => finished)
  return (
    <div className="race-notes">
      {!gameOver && (
        <div className="errand-chip">
          <ArrowUp size={34} strokeWidth={3.5} style={{ transform: `rotate(${goal.angle}deg)` }} />
          <div>
            <strong>{errand.item}</strong>
            <span>
              {goal.feet} ft to {errand.place}
            </span>
          </div>
        </div>
      )}
      {started && !gameOver && left <= 30 && (
        <div className="game-banner" role="status">
          <p>{first ? `${first.name} is done. ${left}s left.` : `${left}s left.`}</p>
        </div>
      )}
      {down && (
        <div className="game-banner" role="status">
          <p>Walking again in {down}</p>
        </div>
      )}
      {signal && (
        <div className={`signal-chip is-${signal.state}`} role="status">
          {signal.state === 'idle' && 'Bump the yellow box to ask to cross'}
          {signal.state === 'wait' && 'WAIT'}
          {signal.state === 'walk' && `WALK ${signal.seconds}`}
        </div>
      )}
      {gameOver && leader && (
        <div className="game-banner" role="status">
          <p>
            {won ? 'All done.' : 'You are out.'} {leader.name} is still running errands. {left}s left.
          </p>
        </div>
      )}
    </div>
  )
}

/** Which game the host wants, which everyone else can see. */
function GamePicker({ game, isHost, onPick }) {
  return (
    <section>
      <div className="race-games" role="group" aria-label="Game">
        {Object.entries(RACES).map(([id, { name }]) => (
          <button key={id} type="button" aria-pressed={id === game} disabled={!isHost} onClick={() => id === game || onPick(id)}>
            {name}
          </button>
        ))}
      </div>
      <p>{RACES[game].text}</p>
    </section>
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
  const winners = results.filter(({ won }) => won)
  if (!winners.length) return 'Nobody made it'
  if (winners.length > 1) return 'It is a tie'
  return winners[0].me ? 'You win' : `${winners[0].name} wins`
}

/** What everyone is waiting for, if anything. */
function statusOf({ me, room, problem, results }) {
  const { racers, phase, host } = room
  const boss = racers.find(({ id }) => id === host)?.name
  if (problem) return PROBLEMS[problem]
  if (!me) return 'Opening the room…'
  if (results) return host === me ? null : `${boss} is the host, and picks what happens next.`
  if (phase === 'racing') return 'A race is going on. You are in the next one.'
  if (phase !== 'lobby' && host === me) return 'The last race is over, and you are the host now.'
  if (phase !== 'lobby') return `You are in. Waiting for ${boss} to go back to the lobby.`
  if (racers.length < 2) return 'Send the link to a friend. They will show up here.'
  return host === me ? 'You are the host. Start when everyone is here.' : `Waiting for ${boss} to start the race.`
}

/** The lobby before a race, and the results after one. */
export function RaceBoard({ me, room, problem, results, name, onName, onColor, onAsk }) {
  const { racers, phase, host, rounds, game } = room
  const isHost = Boolean(me) && host === me
  const wins = (id) => racers.find((racer) => racer.id === id)?.wins
  const status = statusOf({ me, room, problem, results })

  return (
    <div className="race-board">
      <h1>{results ? winnerTitle(results) : 'Race your friends'}</h1>
      <div className="race-body">
        {results ? (
          <ol className="race-people">
            {results.map((racer) => (
              <li key={racer.id}>
                <i style={{ background: racer.color }} />
                <span>{racer.me ? 'You' : racer.name}</span>
                {wins(racer.id) > 0 && <em>{winText(wins(racer.id))}</em>}
                <strong>{scoreText(racer, true)}</strong>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <GamePicker game={game} isHost={isHost && phase === 'lobby'} onPick={(id) => onAsk('game', id)} />
            <InviteLink />
            <Outfit me={me} racers={racers} name={name} onName={onName} onColor={onColor} />
          </>
        )}
        {!results && racers.length > 1 && (
          <ul className={`race-people ${racers.length > 4 ? 'is-many' : ''}`}>
            {racers.map(({ id, name: who, color, wins: won }) => (
              <li key={id}>
                <i style={{ background: colorHex(color) }} />
                <span>{who}</span>
                <em>{[id === me && 'You', id === host && 'Host', won > 0 && winText(won)].filter(Boolean).join(', ')}</em>
              </li>
            ))}
          </ul>
        )}
        {status && (
          <p className="race-status" role="status">
            {status}
          </p>
        )}
        <div className="race-actions">
          {isHost && (results || phase === 'results' || phase === 'finale') && (
            <button type="button" className="btn btn-primary" disabled={phase === 'racing'} onClick={() => onAsk('lobby')}>
              {results ? 'Play again' : 'Back to lobby'}
            </button>
          )}
          {isHost && !results && (phase === 'lobby' || phase === 'racing') && (
            <button type="button" className="btn btn-primary" disabled={racers.length < 2 || phase !== 'lobby'} onClick={() => onAsk('start')}>
              Start race
            </button>
          )}
          {isHost && rounds > 0 && phase !== 'finale' && (
            <button type="button" className="btn btn-ghost" disabled={phase === 'racing'} onClick={() => onAsk('end')}>
              End game
            </button>
          )}
          <Link to="/modes" className="btn btn-ghost" onClick={() => sfx.click()}>
            Leave
          </Link>
        </div>
      </div>
    </div>
  )
}
