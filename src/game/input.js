const KEY_MAP = {
  ArrowUp: 'forward',
  ArrowDown: 'backward',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'forward',
  s: 'backward',
  a: 'left',
  d: 'right',
  W: 'forward',
  S: 'backward',
  A: 'left',
  D: 'right',
}

export function bindGameInput(target, { onMove, onAction }) {
  const onKey = (event) => {
    if (event.key === 'e' || event.key === 'E' || event.key === ' ') {
      event.preventDefault()
      onAction?.()
      return
    }
    const direction = KEY_MAP[event.key]
    if (!direction) return
    event.preventDefault()
    onMove(direction)
  }

  let startX = 0
  let startY = 0
  let tracking = false

  const onTouchStart = (event) => {
    const touch = event.changedTouches[0]
    startX = touch.clientX
    startY = touch.clientY
    tracking = true
  }

  const onTouchEnd = (event) => {
    if (!tracking) return
    tracking = false
    const touch = event.changedTouches[0]
    const dx = touch.clientX - startX
    const dy = touch.clientY - startY
    if (Math.hypot(dx, dy) < 24) {
      onAction?.()
      return
    }
    if (Math.abs(dx) > Math.abs(dy)) onMove(dx > 0 ? 'right' : 'left')
    else onMove(dy > 0 ? 'backward' : 'forward')
  }

  window.addEventListener('keydown', onKey)
  target.addEventListener('touchstart', onTouchStart, { passive: true })
  target.addEventListener('touchend', onTouchEnd, { passive: true })

  return () => {
    window.removeEventListener('keydown', onKey)
    target.removeEventListener('touchstart', onTouchStart)
    target.removeEventListener('touchend', onTouchEnd)
  }
}
