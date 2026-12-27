import { useEffect } from 'react'
import { useGame } from '../context/GameContext.jsx'

export default function AchievementToast() {
  const { toasts, dismissToast } = useGame()

  useEffect(() => {
    if (!toasts.length) return undefined
    const timers = toasts.map((toast) => setTimeout(() => dismissToast(toast.id), 3200))
    return () => timers.forEach(clearTimeout)
  }, [toasts, dismissToast])

  if (!toasts.length) return null

  return (
    <div className="toast-stack">
      {toasts.map((toast) => (
        <div className="toast" key={toast.id}>
          <span>Achievement unlocked</span>
          <strong>{toast.name}</strong>
        </div>
      ))}
    </div>
  )
}
