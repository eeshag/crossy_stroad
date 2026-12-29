import { startTrip } from '../data/trip.js'
import { createEndlessGame } from '../game/endless.js'
import { createErrandGame } from '../game/errands.js'
import { createTripScene } from '../game/tripScene.js'
import GameCanvas from './GameCanvas.jsx'

const FILMS = {
  endless: (canvas, { rules, seed }) => createEndlessGame(canvas, { rules, seed, preview: true }),
  errands: (canvas, { rules, seed }) => createErrandGame(canvas, { rules, seed, preview: true }),
  bus(canvas, { rules: { story } }) {
    const film = createTripScene(canvas, { dark: story.dark, preview: true })
    const { look } = story.pages.start(startTrip(story)).scene
    film.show({ look, act: 'ride' })
    return film
  },
}

/** The real streets of a daily challenge, with traffic but nobody playing. */
export default function DailyScreen({ daily }) {
  return (
    <GameCanvas
      create={(canvas) => FILMS[daily.mode](canvas, daily)}
      id={`${daily.id} ${daily.seed}`}
      className="film"
      label={`The streets in ${daily.name}`}
    />
  )
}
