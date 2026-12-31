import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { GameProvider } from './context/GameContext.jsx'
import Achievements from './pages/Achievements.jsx'
import Challenges from './pages/Challenges.jsx'
import Concepts from './pages/Concepts.jsx'
import Home from './pages/Home.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import Modes from './pages/Modes.jsx'

// The 3D engine is large, so only load it on pages that draw something.
const PlayBus = lazy(() => import('./pages/PlayBus.jsx'))
const PlayChallenge = lazy(() => import('./pages/PlayChallenge.jsx'))
const PlayDaily = lazy(() => import('./pages/PlayDaily.jsx'))
const PlayErrands = lazy(() => import('./pages/PlayErrands.jsx'))
const PlayEndless = lazy(() => import('./pages/PlayEndless.jsx'))
const PlayRace = lazy(() => import('./pages/PlayRace.jsx'))

export default function App() {
  return (
    <GameProvider>
      <Suspense fallback={<div className="scene-loading">Loading…</div>}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/play" element={<PlayEndless />} />
            <Route path="/play/errands" element={<PlayErrands />} />
            <Route path="/play/lanes" element={<PlayEndless challenge="lanes" />} />
            <Route path="/race" element={<PlayRace />} />
            <Route path="/race/:code" element={<PlayRace />} />
            <Route path="/modes" element={<Modes />} />
            <Route path="/bus" element={<PlayBus />} />
            {/* The mode this replaced. */}
            <Route path="/somewhere/*" element={<Navigate to="/bus" replace />} />
            <Route path="/daily/:mode" element={<PlayDaily />} />
            <Route path="/challenges" element={<Challenges />} />
            <Route path="/challenges/:id" element={<PlayChallenge />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/concepts" element={<Concepts />} />
            {/* Any address that is not a page. */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </GameProvider>
  )
}
