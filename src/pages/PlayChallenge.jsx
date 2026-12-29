import { Navigate, useParams } from 'react-router-dom'
import { getChallenge } from '../data/challenges.js'
import { getScenario } from '../data/scenarios.js'
import PlayEndless from './PlayEndless.jsx'
import PlaySomewhere from './PlaySomewhere.jsx'

export default function PlayChallenge() {
  const { id } = useParams()
  const challenge = getChallenge(id)

  if (!challenge) return <Navigate to="/challenges" replace />
  if (challenge.mode === 'lanes') {
    return <PlayEndless challenge="lanes" />
  }

  return <PlaySomewhere scenario={getScenario(challenge.scenarioId)} challenge={challenge} />
}
