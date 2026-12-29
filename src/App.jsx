import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { GameProvider } from './context/GameContext.jsx'
import Achievements from './pages/Achievements.jsx'
import Challenges from './pages/Challenges.jsx'
import Concepts from './pages/Concepts.jsx'
import GetSomewhere from './pages/GetSomewhere.jsx'
import Home from './pages/Home.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import Modes from './pages/Modes.jsx'

// The 3D engine is large, so only load it on pages that draw something.
const PlayChallenge = lazy(() => import('./pages/PlayChallenge.jsx'))
const PlayErrands = lazy(() => import('./pages/PlayErrands.jsx'))
const PlayEndless = lazy(() => import('./pages/PlayEndless.jsx'))
const PlaySomewhere = lazy(() => import('./pages/PlaySomewhere.jsx'))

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
            <Route path="/modes" element={<Modes />} />
            <Route path="/somewhere" element={<GetSomewhere />} />
            <Route path="/somewhere/:id" element={<PlaySomewhere />} />
            <Route path="/challenges" element={<Challenges />} />
            <Route path="/challenges/:id" element={<PlayChallenge />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/concepts" element={<Concepts />} />
          </Route>
        </Routes>
      </Suspense>
    </GameProvider>
  )
}
