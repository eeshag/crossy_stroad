import { useCallback, useEffect, useRef, useState } from 'react'
import { bindGameInput } from '../game/input.js'

export default function GameStage({ createGame, deps = [], children }) {
  const canvasRef = useRef(null)
  const gameRef = useRef(null)
  const [hud, setHud] = useState(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const game = createGame(canvas)
    gameRef.current = game
    setHud(game.getHud())
    const poll = setInterval(() => setHud(game.getHud()), 80)
    const unbind = bindGameInput(canvas, {
      onMove: (direction) => game.move(direction),
      onAction: () => game.action?.(),
    })
    return () => {
      clearInterval(poll)
      unbind()
      game.destroy()
      gameRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const move = useCallback((direction) => {
    gameRef.current?.move(direction)
  }, [])

  const action = useCallback(() => {
    gameRef.current?.action?.()
  }, [])

  const reset = useCallback(() => {
    gameRef.current?.reset()
    setHud(gameRef.current?.getHud() ?? null)
  }, [])

  return (
    <div className="game-stage">
      <canvas ref={canvasRef} className="game-canvas" />
      {typeof children === 'function' ? children({ hud, move, action, reset }) : children}
      <div className="touch-pad">
        <button type="button" onClick={() => move('forward')} aria-label="Forward">▲</button>
        <div>
          <button type="button" onClick={() => move('left')} aria-label="Left">◀</button>
          <button type="button" onClick={() => move('backward')} aria-label="Back">▼</button>
          <button type="button" onClick={() => move('right')} aria-label="Right">▶</button>
        </div>
      </div>
    </div>
  )
}
