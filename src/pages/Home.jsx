import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { getDailyChallenge } from '../data/challenges.js'
import { useGame } from '../context/GameContext.jsx'
import { sfx } from '../lib/audio.js'
import { todayKey } from '../lib/storage.js'

const HeroScene = lazy(() => import('../components/HeroScene.jsx'))

const CLASSIFIEDS = [
  { to: '/concepts', tag: 'Wanted', text: 'Sidewalk. Any condition. Will take one that ends suddenly.' },
  { to: '/leaderboard', tag: 'Lost', text: 'One left shoe, center lane. Last seen during a high score.' },
  { to: '/achievements', tag: 'Awards', text: 'Trophies for walking places. Few have been claimed.' },
]

/** The front page, written from the player's own saved record. */
function leadStory({ games, feet }) {
  if (!games || !feet) {
    return {
      title: 'Area resident to try walking to store',
      body: [
        'A local resident announced plans Tuesday to reach a store across the street without a car.',
        'The store is 90 feet away. Neighbors have offered a ride.',
      ],
    }
  }
  return {
    title: `Pedestrian makes it ${feet.toLocaleString()} feet`,
    body: [
      `A local resident walked ${feet.toLocaleString()} feet on Tuesday, a personal best after ${games.toLocaleString()} ${games === 1 ? 'attempt' : 'attempts'}.`,
      'Officials called the distance "impressive" and "not what the road is for."',
    ],
  }
}

export default function Home() {
  const { state } = useGame()
  const daily = getDailyChallenge()
  const dailyDone = state.challenges.completions[todayKey()]?.completed
  const games = state.stats.gamesPlayed
  const story = leadStory({ games, feet: state.endless.bestDistance })
  const now = new Date()
  const weekday = now.toLocaleDateString('en-US', { weekday: 'long' })

  const stores = [
    { to: '/play', look: 'endless', color: '#3B4252', name: 'Endless Stroad', note: 'Open 24 hours' },
    { to: '/play/errands', look: 'errand', color: '#E9DCC0', name: 'Errand Run', note: 'Parking in front, only' },
    { to: '/somewhere', look: 'somewhere', color: '#A9BDB4', name: 'Get Somewhere', note: '0.4 miles, 1.2 on foot' },
    { to: `/challenges/${daily.id}`, look: 'daily', color: '#C9785F', name: daily.name, note: dailyDone ? 'Today: sold out' : "Today's special" },
  ]

  return (
    <div className="mall-home">
      <h1 className="visually-hidden">Crossy Stroad</h1>
      <section className="mall">
        <Suspense fallback={null}>
          <HeroScene stores={stores} />
        </Suspense>
      </section>

      <section className="driveway" id="about">
        <article className="paper">
          <header className="paper-head">
            <p>Free in every driveway</p>
            <h2>The Suburban Times</h2>
            <p>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          </header>

          <div className="paper-body">
            <div className="paper-lead">
              <h3>{story.title}</h3>
              <div className="paper-columns">
                {story.body.map((line) => (
                  <p key={line}>{line.replace('Tuesday', weekday)}</p>
                ))}
                <p>
                  Crossy Stroad is a game about crossing streets that were never meant to be crossed.{' '}
                  <Link to="/play">The next attempt</Link> can begin at any time.
                </p>
              </div>
            </div>

            <div className="paper-side">
              <h4>{dailyDone ? 'Done for today' : 'Today only'}</h4>
              <h3>{daily.name}</h3>
              <p>
                {daily.objective} You have {daily.timeLimit} seconds.
              </p>
              <Link to={`/challenges/${daily.id}`} className="paper-coupon" onClick={() => sfx.click()}>
                {dailyDone ? 'Do it again anyway' : 'Take the challenge'}
              </Link>
            </div>
          </div>

          <div className="paper-foot">
            <table>
              <caption>Your record</caption>
              <tbody>
                <tr>
                  <th scope="row">Endless high score</th>
                  <td>{state.endless.highScore.toLocaleString()}</td>
                </tr>
                <tr>
                  <th scope="row">Farthest walked</th>
                  <td>{state.endless.bestDistance.toLocaleString()} ft</td>
                </tr>
                <tr>
                  <th scope="row">Most errands</th>
                  <td>{state.errands.best.toLocaleString()}</td>
                </tr>
                <tr>
                  <th scope="row">Games played</th>
                  <td>{games.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
            <div className="paper-ads">
              <h4>Classifieds</h4>
              {CLASSIFIEDS.map(({ to, tag, text }) => (
                <Link key={to} to={to}>
                  <strong>{tag}:</strong> {text}
                </Link>
              ))}
            </div>
          </div>
          <p className="paper-print">Scores are saved on this device only.</p>
        </article>
      </section>
    </div>
  )
}
