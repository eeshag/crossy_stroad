import { useCallback, useEffect, useRef } from 'react'
import { createTripScene } from '../game/tripScene.js'
import GameCanvas from './GameCanvas.jsx'

/**
 * The 3D road behind the story. A new `id` replays the scene. In a race,
 * friends() lists who is standing here with you, and `shirt` is your color.
 */
export default function TripScene({ id, scene, dark = false, onPass, friends, shirt }) {
  const view = useRef(null)
  const latest = useRef({ scene, onPass, friends })

  const create = useCallback((canvas) => {
    view.current = createTripScene(canvas, { dark, shirt, onPass: (count) => latest.current.onPass(count), friends: () => latest.current.friends?.() ?? [] })
    return view.current
  }, [dark, shirt])

  useEffect(() => {
    latest.current = { scene, onPass, friends }
  })

  useEffect(() => {
    view.current?.show(latest.current.scene)
  }, [id])

  return <GameCanvas create={create} id="trip" className="game-canvas" label="The road, with a bus stop and traffic" />
}
