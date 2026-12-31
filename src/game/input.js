const KEY_MAP = {
  arrowup: 'forward',
  arrowdown: 'backward',
  arrowleft: 'left',
  arrowright: 'right',
  w: 'forward',
  s: 'backward',
  a: 'left',
  d: 'right',
}
const SWIPE_DISTANCE = 24

/**
 * onMove(direction, { repeat }) for hops, onAction() for Space, E, or a tap,
 * and onConfirm() for Space or Enter; it returns true if it restarted the game.
 */
export function bindGameInput(target, { onMove, onAction, onConfirm }) {
  const onKey = (event) => {
    // Leave browser shortcuts such as Ctrl+S and Ctrl+A alone.
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.target.closest?.('input')) return
    const key = event.key.toLowerCase()
    if (key === ' ' || key === 'enter' || key === 'e') {
      if (event.target.closest?.('button, a')) return
      event.preventDefault()
      if (event.repeat) return
      if (key !== 'e' && onConfirm?.()) return
      if (key !== 'enter') onAction?.()
      return
    }
    const direction = KEY_MAP[key]
    if (!direction) return
    event.preventDefault()
    onMove(direction, { repeat: event.repeat })
  }

  let origin = null

  const onTouchStart = (event) => {
    const touch = event.changedTouches[0]
    origin = { x: touch.clientX, y: touch.clientY }
  }

  // Hop as soon as the finger has clearly moved, without waiting for release.
  const onTouchMove = (event) => {
    if (!origin) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - origin.x
    const dy = touch.clientY - origin.y
    if (Math.hypot(dx, dy) < SWIPE_DISTANCE) return
    origin = null
    if (Math.abs(dx) > Math.abs(dy)) onMove(dx > 0 ? 'right' : 'left')
    else onMove(dy > 0 ? 'backward' : 'forward')
  }

  const onTouchEnd = () => {
    if (origin) onAction?.()
    origin = null
  }

  const onTouchCancel = () => {
    origin = null
  }

  window.addEventListener('keydown', onKey)
  target.addEventListener('touchstart', onTouchStart, { passive: true })
  target.addEventListener('touchmove', onTouchMove, { passive: true })
  target.addEventListener('touchend', onTouchEnd, { passive: true })
  target.addEventListener('touchcancel', onTouchCancel, { passive: true })

  return () => {
    window.removeEventListener('keydown', onKey)
    target.removeEventListener('touchstart', onTouchStart)
    target.removeEventListener('touchmove', onTouchMove)
    target.removeEventListener('touchend', onTouchEnd)
    target.removeEventListener('touchcancel', onTouchCancel)
  }
}
