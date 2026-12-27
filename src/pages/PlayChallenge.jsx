import { useParams } from 'react-router-dom'
import { challengeScenario, getChallenge } from '../data/challenges.js'
import PlayEndless from './PlayEndless.jsx'
import PlaySomewhere from './PlaySomewhere.jsx'

export default function PlayChallenge() {
  const { id } = useParams()
  const challenge = getChallenge(id)

  if (challenge.mode === 'lanes') {
    return <PlayEndless challenge="lanes" />
  }

  return <PlaySomewhere scenarioOverride={challengeScenario(challenge)} challenge={challenge} />
}
