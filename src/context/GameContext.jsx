import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { ACHIEVEMENTS, achievementProgress } from '../data/achievements.js'
import { getDailyChallenge } from '../data/challenges.js'
import { sfx, setAudioEnabled } from '../lib/audio.js'
import { loadState, saveState, todayKey } from '../lib/storage.js'

const GameContext = createContext(null)

function unlockFromStats(state) {
  const unlocked = []
  const next = { ...state, achievements: { ...state.achievements } }
  ACHIEVEMENTS.forEach((achievement) => {
    const progress = achievementProgress(next, achievement)
    const already = next.achievements[achievement.id]?.unlockedAt
    if (progress >= achievement.goal && !already) {
      next.achievements[achievement.id] = {
        unlockedAt: new Date().toISOString(),
        progress,
      }
      unlocked.push(achievement)
    } else if (next.achievements[achievement.id]) {
      next.achievements[achievement.id] = {
        ...next.achievements[achievement.id],
        progress,
      }
    }
  })
  return { state: next, unlocked }
}

export function GameProvider({ children }) {
  const [state, setState] = useState(() => loadState())
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    setAudioEnabled(state.settings.audio)
    saveState(state)
  }, [state])

  const pushToasts = useCallback((unlocked) => {
    if (!unlocked.length) return
    sfx.achievement()
    setToasts((current) => [
      ...current,
      // Strict Mode runs updaters twice in development, so skip repeats.
      ...unlocked.filter((achievement) => !current.some((toast) => toast.id === achievement.id)),
    ])
  }, [])

  const update = useCallback((recipe) => {
    setState((current) => {
      const drafted = recipe(structuredClone(current))
      const { state: next, unlocked } = unlockFromStats(drafted)
      if (unlocked.length) queueMicrotask(() => pushToasts(unlocked))
      return next
    })
  }, [pushToasts])

  const setAudio = useCallback((audio) => {
    update((draft) => {
      draft.settings.audio = audio
      return draft
    })
  }, [update])

  const recordEndless = useCallback((result) => {
    update((draft) => {
      draft.stats.gamesPlayed += 1
      draft.stats.totalDistance += result.distance ?? 0
      draft.stats.sidewalkGaps += result.stats?.sidewalkGaps ?? 0
      draft.stats.trafficSections += result.stats?.trafficSections ?? 0
      draft.stats.maxLanesCrossed = Math.max(draft.stats.maxLanesCrossed, result.stats?.maxLanesCrossed ?? 0)
      draft.endless.highScore = Math.max(draft.endless.highScore, result.score ?? 0)
      draft.endless.bestDistance = Math.max(draft.endless.bestDistance, result.distance ?? 0)
      draft.stats.recentScores = [
        {
          mode: result.mode ?? 'Endless Stroad',
          score: result.score ?? 0,
          distance: result.distance ?? 0,
          date: new Date().toISOString(),
          label: result.label ?? 'Endless run',
        },
        ...draft.stats.recentScores,
      ].slice(0, 12)
      return draft
    })
  }, [update])

  const recordErrands = useCallback((result) => {
    update((draft) => {
      draft.stats.gamesPlayed += 1
      draft.stats.totalDistance += result.distance ?? 0
      draft.errands.best = Math.max(draft.errands.best, result.score ?? 0)
      draft.stats.recentScores = [
        {
          mode: 'Errand Run',
          score: result.score ?? 0,
          distance: result.distance ?? 0,
          date: new Date().toISOString(),
          label: 'Errands finished',
        },
        ...draft.stats.recentScores,
      ].slice(0, 12)
      return draft
    })
  }, [update])

  const recordSomewhere = useCallback((scenario, result) => {
    update((draft) => {
      draft.stats.gamesPlayed += 1
      draft.stats.totalDistance += result.distance ?? 0
      if (result.won) {
        draft.stats.destinationsReached += 1
        draft.stats.somewhereWins += 1
        if (scenario.parkingLevel) draft.stats.parkingCompleted = 1
        if (scenario.transit && result.usedBus) draft.stats.transitCompleted = 1
        if (scenario.utopia) draft.stats.utopiaCompleted = 1
        const prev = draft.getSomewhere.completed[scenario.id]
        draft.getSomewhere.completed[scenario.id] = {
          completed: true,
          bestSeconds: Math.min(prev?.bestSeconds ?? Infinity, scenario.timeLimit - result.timeLeft),
          bestScore: Math.max(prev?.bestScore ?? 0, result.score ?? 0),
        }
      }
      draft.stats.recentScores = [
        {
          mode: 'Get Somewhere',
          score: result.score ?? 0,
          distance: result.distance ?? 0,
          date: new Date().toISOString(),
          label: scenario.name,
        },
        ...draft.stats.recentScores,
      ].slice(0, 12)
      return draft
    })
  }, [update])

  const recordChallenge = useCallback((challenge, result) => {
    update((draft) => {
      const date = todayKey()
      draft.stats.gamesPlayed += 1
      draft.stats.totalDistance += result.distance ?? 0
      if (result.stats) {
        draft.stats.sidewalkGaps += result.stats.sidewalkGaps ?? 0
        draft.stats.trafficSections += result.stats.trafficSections ?? 0
        draft.stats.maxLanesCrossed = Math.max(draft.stats.maxLanesCrossed, result.stats.maxLanesCrossed ?? 0)
      }
      if (result.won) {
        if (challenge.id === getDailyChallenge().id) {
          draft.challenges.completions[date] = {
            id: challenge.id,
            score: Math.max(draft.challenges.completions[date]?.score ?? 0, result.score ?? 0),
            completed: true,
          }
        }
        draft.challenges.best[challenge.id] = Math.max(draft.challenges.best[challenge.id] ?? 0, result.score ?? 0)
        if (challenge.scenarioId === 'parking-purgatory') draft.stats.parkingCompleted = 1
        if (challenge.scenarioId === 'last-bus') draft.stats.transitCompleted = 1
        if (challenge.scenarioId === 'walkable-utopia') draft.stats.utopiaCompleted = 1
        if (challenge.mode === 'somewhere') draft.stats.destinationsReached += 1
      }
      draft.stats.recentScores = [
        {
          mode: 'Daily Challenge',
          score: result.score ?? 0,
          distance: result.distance ?? 0,
          date: new Date().toISOString(),
          label: challenge.name,
        },
        ...draft.stats.recentScores,
      ].slice(0, 12)
      return draft
    })
  }, [update])

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const value = useMemo(
    () => ({
      state,
      toasts,
      setAudio,
      recordEndless,
      recordErrands,
      recordSomewhere,
      recordChallenge,
      dismissToast,
    }),
    [state, toasts, setAudio, recordEndless, recordErrands, recordSomewhere, recordChallenge, dismissToast],
  )

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame() {
  const value = useContext(GameContext)
  if (!value) throw new Error('useGame must be used within GameProvider')
  return value
}
