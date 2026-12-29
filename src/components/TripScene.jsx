import { useCallback, useEffect, useRef } from 'react'
import { createTripScene } from '../game/tripScene.js'
import GameCanvas from './GameCanvas.jsx'

/** The 3D road behind the story. A new `id` replays the scene. */
export default function TripScene({ id, scene, dark = false, onPass }) {
  const view = useRef(null)
  const latest = useRef({ scene, onPass })

  const create = useCallback((canvas) => {
    view.current = createTripScene(canvas, { dark, onPass: (count) => latest.current.onPass(count) })
    return view.current
  }, [dark])

  useEffect(() => {
    latest.current = { scene, onPass }
  })

  useEffect(() => {
    view.current?.show(latest.current.scene)
  }, [id])

  return <GameCanvas create={create} id="trip" className="game-canvas" label="The road, with a bus stop and traffic" />
}
