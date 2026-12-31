import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { ACHIEVEMENTS, achievementProgress } from '../data/achievements.js'
import { clockText, ENDINGS, madeIt } from '../data/trip.js'
import { sfx, setAudioEnabled } from '../lib/audio.js'
import { loadState, saveState } from '../lib/storage.js'

const GameContext = createContext(null)
const FEET_PER_STEP = 18

function finishDaily(draft, { date, mode }) {
  draft.daily[date] = { ...draft.daily[date], [mode]: true }
}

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

  /** What friends see over your head in a race. */
  const setName = useCallback((name) => {
    update((draft) => {
      draft.settings.name = name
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
      // Races let you keep going after a hit, so they do not count as a best.
      if (!result.label) draft.errands.best = Math.max(draft.errands.best, result.score ?? 0)
      draft.stats.recentScores = [
        {
          mode: result.mode ?? 'Errand Run',
          score: result.score ?? 0,
          distance: result.distance ?? 0,
          date: new Date().toISOString(),
          label: result.label ?? 'Errands finished',
        },
        ...draft.stats.recentScores,
      ].slice(0, 12)
      return draft
    })
  }, [update])

  const recordTrip = useCallback((trip, daily = null, race = null) => {
    update((draft) => {
      const distance = trip.steps * FEET_PER_STEP
      const arrived = ['hired', 'grit', 'late', 'filled', 'won'].includes(trip.ending)
      // Only the job interview's endings are collected.
      if (!daily && !race) draft.trip.endings[trip.ending] = true
      draft.stats.gamesPlayed += 1
      draft.stats.totalDistance += distance
      if (arrived) draft.stats.destinationsReached += 1
      if (arrived && trip.spent.ride > 0) draft.stats.transitCompleted = 1
      if (daily && madeIt(trip)) finishDaily(draft, daily)
      draft.stats.recentScores = [
        {
          mode: race ? 'Race' : daily ? 'Daily Challenge' : 'Take the Bus',
          score: clockText(trip.clock),
          distance,
          date: new Date().toISOString(),
          label: race ?? daily?.name ?? ENDINGS[trip.ending].title,
        },
        ...draft.stats.recentScores,
      ].slice(0, 12)
      return draft
    })
  }, [update])

  /** A daily challenge in Endless or Errand Run. High scores stay as they are. */
  const recordDaily = useCallback((daily, result) => {
    update((draft) => {
      draft.stats.gamesPlayed += 1
      draft.stats.totalDistance += result.distance ?? 0
      draft.stats.sidewalkGaps += result.stats?.sidewalkGaps ?? 0
      draft.stats.trafficSections += result.stats?.trafficSections ?? 0
      draft.stats.maxLanesCrossed = Math.max(draft.stats.maxLanesCrossed, result.stats?.maxLanesCrossed ?? 0)
      if (result.won) finishDaily(draft, daily)
      draft.stats.recentScores = [
        {
          mode: 'Daily Challenge',
          score: result.won ? 'Done' : `${result.progress.done}/${result.progress.count}`,
          distance: result.distance ?? 0,
          date: new Date().toISOString(),
          label: daily.name,
        },
        ...draft.stats.recentScores,
      ].slice(0, 12)
      return draft
    })
  }, [update])

  const recordChallenge = useCallback((challenge, result) => {
    update((draft) => {
      draft.stats.gamesPlayed += 1
      draft.stats.totalDistance += result.distance ?? 0
      if (result.stats) {
        draft.stats.sidewalkGaps += result.stats.sidewalkGaps ?? 0
        draft.stats.trafficSections += result.stats.trafficSections ?? 0
        draft.stats.maxLanesCrossed = Math.max(draft.stats.maxLanesCrossed, result.stats.maxLanesCrossed ?? 0)
      }
      if (result.won) {
        draft.challenges.best[challenge.id] = Math.max(draft.challenges.best[challenge.id] ?? 0, result.score ?? 0)
        if (challenge.scenarioId === 'parking-purgatory') draft.stats.parkingCompleted = 1
        if (challenge.scenarioId === 'walkable-utopia') draft.stats.utopiaCompleted = 1
        if (challenge.mode === 'somewhere') draft.stats.destinationsReached += 1
      }
      draft.stats.recentScores = [
        {
          mode: 'Side street',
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

  const castVote = useCallback((id, vote) => {
    update((draft) => {
      draft.town.votes[id] = vote
      return draft
    })
  }, [update])

  const clearVotes = useCallback(() => {
    update((draft) => {
      draft.town.votes = {}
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
      setName,
      recordEndless,
      recordErrands,
      recordTrip,
      recordDaily,
      recordChallenge,
      castVote,
      clearVotes,
      dismissToast,
    }),
    [state, toasts, setAudio, setName, recordEndless, recordErrands, recordTrip, recordDaily, recordChallenge, castVote, clearVotes, dismissToast],
  )

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame() {
  const value = useContext(GameContext)
  if (!value) throw new Error('useGame must be used within GameProvider')
  return value
}
