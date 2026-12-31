import { useCallback, useRef, useState } from 'react'
import { bindGameInput } from '../game/input.js'
import GameCanvas from './GameCanvas.jsx'

const HUD_INTERVAL = 80
// Ignore the restart key briefly, so mashing hop does not skip the ending.
const RESTART_DELAY = 700

export default function GameStage({ createGame, id, canRestart = true, children }) {
  const gameRef = useRef(null)
  const [hud, setHud] = useState(null)

  const reset = useCallback(() => {
    gameRef.current?.reset()
    setHud(gameRef.current?.getHud() ?? null)
  }, [])

  const create = (canvas) => {
    const game = createGame(canvas)
    gameRef.current = game
    let endedAt = 0
    const poll = setInterval(() => {
      const next = game.getHud()
      if (!next.gameOver) endedAt = 0
      else if (!endedAt) endedAt = performance.now()
      setHud(next)
    }, HUD_INTERVAL)
    const unbind = bindGameInput(canvas, {
      onMove: game.move,
      onAction: game.action,
      onConfirm: () => {
        if (!canRestart || !endedAt || performance.now() - endedAt < RESTART_DELAY) return false
        endedAt = 0
        reset()
        return true
      },
    })
    return {
      destroy() {
        clearInterval(poll)
        unbind()
        game.destroy()
        gameRef.current = null
      },
    }
  }

  const move = useCallback((direction) => gameRef.current?.move(direction), [])
  const action = useCallback(() => gameRef.current?.action?.(), [])

  // Hop on press rather than release, so the pad feels immediate.
  const pad = (direction, label, icon) => (
    <button
      type="button"
      aria-label={label}
      onPointerDown={() => move(direction)}
      onClick={(event) => event.detail === 0 && move(direction)}
    >
      {icon}
    </button>
  )

  return (
    <div className="game-stage">
      <GameCanvas create={create} id={id} className="game-canvas" label="Game view" />
      {typeof children === 'function' ? children({ hud, move, action, reset }) : children}
      <div className="touch-pad">
        {pad('forward', 'Forward', '▲')}
        <div>
          {pad('left', 'Left', '◀')}
          {pad('backward', 'Back', '▼')}
          {pad('right', 'Right', '▶')}
        </div>
      </div>
    </div>
  )
}
