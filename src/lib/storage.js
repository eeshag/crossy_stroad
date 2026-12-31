const KEY = 'crossy-stroad-v1'

export const DEFAULT_STATE = {
  settings: { audio: true, name: '' },
  endless: { highScore: 0, bestDistance: 0 },
  errands: { best: 0 },
  stats: {
    gamesPlayed: 0,
    totalDistance: 0,
    recentScores: [],
    sidewalkGaps: 0,
    trafficSections: 0,
    maxLanesCrossed: 0,
    destinationsReached: 0,
    transitCompleted: 0,
    parkingCompleted: 0,
    utopiaCompleted: 0,
  },
  // Endings found in Take the Bus: { endingId: true }.
  trip: { endings: {} },
  // Daily challenges finished: { '2026-01-31': { endless: true } }.
  daily: {},
  // Best scores on the side streets: { challengeId: score }.
  challenges: { best: {} },
  achievements: {},
  // Votes on the Concepts page: { conceptId: 'approved' | 'denied' }.
  town: { votes: {} },
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function merge(base, extra) {
  if (!extra || typeof extra !== 'object') return clone(base)
  const out = clone(base)
  for (const [key, value] of Object.entries(extra)) {
    if (value && typeof value === 'object' && !Array.isArray(value) && typeof out[key] === 'object') {
      out[key] = merge(out[key] ?? {}, value)
    } else if (value !== undefined) {
      out[key] = value
    }
  }
  return out
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return clone(DEFAULT_STATE)
    return merge(DEFAULT_STATE, JSON.parse(raw))
  } catch {
    return clone(DEFAULT_STATE)
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Private browsing or full storage: keep playing without saving.
  }
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
