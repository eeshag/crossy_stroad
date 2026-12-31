import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DailyLeft } from '../components/DailyParts.jsx'
import GameStage from '../components/GameStage.jsx'
import TripScene from '../components/TripScene.jsx'
import { useGame } from '../context/GameContext.jsx'
import {
  canPick,
  choose,
  clockText,
  earlyText,
  endingFor,
  ENDINGS,
  finishWalk,
  getHit,
  INTERVIEW,
  leaveBus,
  madeIt,
  MAX_HITS,
  PACE,
  pageFor,
  runOutOfTime,
  START,
  startTrip,
} from '../data/trip.js'
import { WALKS } from '../data/tripWalks.js'
import { createSomewhereGame } from '../game/somewhere.js'
import { sfx } from '../lib/audio.js'

const ARRIVE_DELAY = 700

/** Whole minutes left before the clock on screen passes the deadline. */
const minutesLeft = (clock, deadline) => Math.max(0, deadline - Math.floor(clock))

function Status({ trip, clock = trip.clock, goal }) {
  const { cash, deadline, story } = trip
  const late = deadline === null ? clock > INTERVIEW : minutesLeft(clock, deadline) <= 10
  return (
    <div className="game-hud">
      <div className={late ? 'is-urgent' : undefined}>
        <span>Time</span>
        <strong>{clockText(clock)}</strong>
      </div>
      <div>
        <span>{story?.place ?? 'Interview'}</span>
        <strong>{clockText(deadline ?? INTERVIEW)}</strong>
      </div>
      {deadline !== null && (
        <div className={late ? 'is-urgent' : undefined}>
          <span>Time left</span>
          <strong>{minutesLeft(clock, deadline)} min</strong>
        </div>
      )}
      <div>
        <span>Cash</span>
        <strong>${cash}</strong>
      </div>
      {goal && (
        <div className="trip-goal">
          <span>Walk to</span>
          <strong>{goal}</strong>
        </div>
      )}
    </div>
  )
}

/** Drawn over a walk. Reports each crash, and the arrival, exactly once. */
function WalkOverlay({ trip, hud, reset, onHit, onArrive, onLate }) {
  const reported = useRef(false)
  const over = Boolean(hud?.gameOver)

  useEffect(() => {
    if (!over) {
      reported.current = false
      return undefined
    }
    if (!hud.won) {
      if (!reported.current) onHit(hud)
      reported.current = true
      return undefined
    }
    const timer = setTimeout(() => onArrive(hud), ARRIVE_DELAY)
    return () => clearTimeout(timer)
    // The result does not change once the walk is over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])

  const down = over && !hud.won
  const goal = trip.walk.goal ?? WALKS[trip.walk.id].goal
  // A crash is already on the clock by the time this is drawn.
  const clock = trip.clock + (down ? 0 : (hud?.elapsed ?? 0) * PACE)
  const left = MAX_HITS - trip.hits
  const late = !trip.race && trip.deadline !== null && !over && clock >= trip.deadline + 1

  useEffect(() => {
    if (late) onLate(hud)
    // Once is enough: this ends the trip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [late])

  return (
    <>
      <Status trip={trip} clock={clock} goal={goal} />
      {!hud?.started && !over && (
        <div className="game-banner trip-hint">
          <p>
            Walk to {goal}. Every second takes two minutes.
          </p>
        </div>
      )}
      {down && (
        <div className="trip-card is-hit">
          <h2>The driver did not see you</h2>
          <div className="trip-body">
            <p>
              You lose 15 minutes and some skin.
              {!trip.race && ` You can take ${left === 1 ? 'no more' : 'one more'} of these before somebody calls an ambulance.`}
            </p>
            <button type="button" className="trip-choice" onClick={reset}>
              Get up and try again
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/** The 12 does not announce much, so you have to watch for your stop. */
function RideControls({ stops, passed, onPull }) {
  return (
    <>
      <ol className="trip-stops">
        {stops.map((stop, i) => (
          <li key={stop} className={i < passed ? 'is-past' : i === passed ? 'is-next' : undefined}>
            {stop}
            {i === passed && <em>next</em>}
          </li>
        ))}
      </ol>
      <button type="button" className="trip-choice is-cord" onClick={onPull}>
        Pull the cord
      </button>
    </>
  )
}

function Story({ trip, daily, passed, ready, onChoose, onPull }) {
  const page = pageFor(trip)
  return (
    <section className="trip-card" key={`${trip.page}-${trip.clock}`} aria-live="polite">
      <h1>{page.title}</h1>
      <div className="trip-body">
        {daily && trip.page === 'start' && (
          <p className="trip-daily">
            <strong>{daily.goal}</strong>
          </p>
        )}
        <p>{page.text}</p>
        {page.stops && <RideControls stops={page.stops} passed={passed} onPull={onPull} />}
        {page.choices.map((choice, i) => {
          const possible = canPick(trip, choice)
          const price = choice.cost ? `$${choice.cost}` : null
          return (
            <button key={choice.label} type="button" className="trip-choice" disabled={!possible || !ready} onClick={() => onChoose(choice)}>
              <kbd>{i + 1}</kbd>
              <span>{choice.label}</span>
              <em>{possible ? [choice.note, price].filter(Boolean).join(', ') : `${price}, you have $${trip.cash}`}</em>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function Ending({ trip, daily, found, onRestart }) {
  const { title, text, lesson } = endingFor(trip)
  const { walk, wait, ride } = trip.spent
  const all = Object.entries(ENDINGS)
  const won = daily && madeIt(trip)
  const early = won && trip.deadline - trip.clock
  return (
    <section className="trip-card is-ending" aria-live="polite">
      <h1>{title}</h1>
      <div className="trip-body">
        {won && (
          <p>
            <strong>
              You got there at {clockText(trip.clock)}, {early ? `${early} ${early === 1 ? 'minute' : 'minutes'} early` : 'exactly on time'}.
            </strong>
          </p>
        )}
        <p>{text}</p>
        {trip.clock > (trip.story?.start.clock ?? START) && (
          <dl className="trip-times">
            <div>
              <dt>Walking</dt>
              <dd>{walk} min</dd>
            </div>
            <div>
              <dt>Waiting</dt>
              <dd>{wait} min</dd>
            </div>
            <div>
              <dt>Riding</dt>
              <dd>{ride} min</dd>
            </div>
            {!daily && (
              <div className="is-car">
                <dt>By car</dt>
                <dd>9 min</dd>
              </div>
            )}
          </dl>
        )}
        <p>
          <strong>What went on here:</strong> {lesson}
        </p>
        {daily ? (
          <>
            <h2>{won ? 'Daily challenge finished' : 'Not finished yet'}</h2>
            <p>{won ? <DailyLeft mode="bus" /> : `${daily.name}: ${daily.goal}`}</p>
          </>
        ) : (
          <>
            <h2>
              Endings found: {all.filter(([id]) => found[id]).length} of {all.length}
            </h2>
            <ul className="trip-endings">
              {all.map(([id, ending]) => (
                <li key={id} className={id === trip.ending ? 'is-now' : undefined}>
                  {found[id] ? ending.title : '???'}
                </li>
              ))}
            </ul>
          </>
        )}
        <button type="button" className="trip-choice" onClick={onRestart}>
          {won ? 'Play again' : daily ? 'Start over' : 'Try another way'}
        </button>
        <Link to={daily ? '/challenges' : '/concepts#transit-frequency'} className="trip-more">
          {daily ? "Today's challenges" : 'Vote on a better bus'}
        </Link>
      </div>
    </section>
  )
}

/** In a race, how it went for you while the others are still at it. */
function RaceEnding({ trip }) {
  const spare = trip.deadline - trip.clock
  const won = trip.ending === 'won'
  const { title, text } = endingFor(won && spare < 0 ? { ...trip, ending: 'missed' } : trip)
  return (
    <section className="trip-card" aria-live="polite">
      <h1>{title}</h1>
      <div className="trip-body">
        <p>
          <strong>{won ? `You got there at ${clockText(trip.clock)}, ${earlyText(spare)}.` : 'You did not get there, so this one does not count.'}</strong>
        </p>
        <p>{text}</p>
      </div>
    </section>
  )
}

const ENDING_SCENES = {
  bench: { look: 'strip', act: 'wait' },
  gym: { look: 'strip', act: 'wait' },
  car: { look: 'highway', act: 'wait' },
  home: { look: 'home', act: 'leave' },
  garage: { look: 'lot', act: 'parked' },
  ambulance: { look: 'highway', act: 'wait' },
  missed: { look: 'strip', act: 'leave' },
}

/**
 * A choose-your-own-adventure bus trip where you walk the walks yourself.
 * BusRace.jsx passes `race`: { seed, story, color, ready, over, out, friends,
 * onTrip, onHop }. Its children are drawn on top.
 */
export default function PlayBus({ daily = null, race = null, children }) {
  const { state, recordTrip } = useGame()
  const [trip, setTrip] = useState(() => startTrip(race?.story ?? daily?.rules.story, Boolean(race)))
  const [passed, setPassed] = useState(0)
  const { ending, walk } = trip
  const found = ending ? { ...state.trip.endings, [ending]: true } : state.trip.endings

  const onTrip = race?.onTrip
  // Out of the race, or the results are up: nothing left to do but look.
  const watching = Boolean(race && (race.over || (race.out && !ending)))

  const update = useCallback((next) => {
    setPassed(0)
    setTrip(next)
    onTrip?.(next)
    if (next.ending) {
      if (!onTrip) recordTrip(next, daily)
      if (madeIt(next)) sfx.win()
      else sfx.bump()
    }
  }, [recordTrip, daily, onTrip])

  const pick = (choice) => {
    if (!canPick(trip, choice) || watching || race?.ready === false) return
    if (choice.cost) sfx.bus()
    else sfx.click()
    update(choose(trip, choice))
  }

  const pull = () => {
    sfx.button()
    update(leaveBus(trip, passed))
  }

  const onPass = (count) => {
    if (!pageFor(trip).stops || ending || watching) return
    // Riding past the last stop decides for you.
    if (count >= pageFor(trip).stops.length - 1) update(leaveBus(trip, count))
    else setPassed(count)
  }

  const restart = () => {
    sfx.start()
    update(startTrip(daily?.rules.story))
  }

  // Number keys pick a choice.
  const press = useRef(null)
  useEffect(() => {
    press.current = (key) => {
      if (walk || ending) return
      const choice = pageFor(trip).choices[Number(key) - 1]
      if (choice) pick(choice)
    }
  })
  useEffect(() => {
    const onKey = (event) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || !/^[1-9]$/.test(event.key)) return
      press.current(event.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (walk) {
    return (
      <div className="play-page">
        <GameStage id={walk.id} createGame={(canvas) => createSomewhereGame(canvas, { scenario: { ...WALKS[walk.id], timeLimit: Infinity, dark: trip.story?.dark }, seed: race?.seed ?? daily?.seed, race: race && { walk: walk.id, friends: race.friends, color: race.color, onHop: race.onHop } })}>
          {({ hud, reset }) => !watching && (
            <WalkOverlay
              trip={trip}
              hud={hud}
              reset={reset}
              onHit={(result) => update(getHit(trip, result))}
              onLate={(result) => update(runOutOfTime(trip, result))}
              onArrive={(result) => update(finishWalk(trip, result))}
            />
          )}
        </GameStage>
        {children}
      </div>
    )
  }

  // Whoever has arrived waits together at the end.
  const place = ending === 'won' ? 'arrived' : (ending ?? trip.page)
  const friends = () => race.friends().filter((friend) => friend.page === place && !friend.walk)
  const sign = trip.story?.sign
  const scene = ending ? (ENDING_SCENES[ending] ?? { look: 'office', act: 'wait', sign }) : pageFor(trip).scene
  return (
    <div className="play-page">
      <div className="game-stage">
        <TripScene id={`${ending ?? trip.page}-${trip.clock}`} scene={scene} dark={trip.story?.dark} onPass={onPass} friends={race ? friends : undefined} shirt={race?.color} />
        {!race?.over && <Status trip={trip} />}
        {watching ? null : ending && race ? (
          <RaceEnding trip={trip} />
        ) : ending ? (
          <Ending trip={trip} daily={daily} found={found} onRestart={restart} />
        ) : (
          <Story trip={trip} daily={daily} passed={passed} ready={race?.ready !== false} onChoose={pick} onPull={pull} />
        )}
      </div>
      {children}
    </div>
  )
}
