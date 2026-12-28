import { useEffect, useRef, useState } from 'react'

/**
 * Mounts a 3D scene on a canvas of its own. Each mount gets a fresh canvas,
 * because a WebGL context cannot be reused once it has been released.
 * `create(canvas)` returns an object with destroy(); it re-runs when `id` changes.
 */
export default function GameCanvas({ create, id, className, label }) {
  const hostRef = useRef(null)
  const createRef = useRef(create)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    createRef.current = create
  })

  useEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.className = 'scene-canvas'
    hostRef.current.append(canvas)
    let scene = null
    try {
      scene = createRef.current(canvas)
    } catch (error) {
      console.error('Could not start the 3D scene', error)
      setFailed(true)
    }
    return () => {
      scene?.destroy()
      canvas.remove()
    }
  }, [id])

  return (
    <div ref={hostRef} className={className} role="img" aria-label={label}>
      {failed && <p className="scene-error">This game needs WebGL, which this browser has turned off or does not support.</p>}
    </div>
  )
}
