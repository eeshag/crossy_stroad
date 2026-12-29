import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { getDailies } from '../data/daily.js'
import PlayBus from './PlayBus.jsx'
import PlayEndless from './PlayEndless.jsx'
import PlayErrands from './PlayErrands.jsx'

const GAMES = { endless: PlayEndless, errands: PlayErrands, bus: PlayBus }

function Daily({ mode }) {
  // Chosen once, so a game that runs past midnight keeps its rules.
  const [daily] = useState(() => getDailies().find((item) => item.mode === mode))
  const Game = GAMES[mode]
  return <Game daily={daily} />
}

/** Today's challenge for one mode: that mode's own game, with special rules. */
export default function PlayDaily() {
  const { mode } = useParams()
  if (!Object.hasOwn(GAMES, mode)) return <Navigate to="/challenges" replace />
  return <Daily key={mode} mode={mode} />
}
