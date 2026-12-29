import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import Paper from '../components/Paper.jsx'
import { CONCEPTS } from '../data/concepts.js'
import { finishedToday, getDailies } from '../data/daily.js'
import { townNews } from '../data/townNews.js'
import { useGame } from '../context/GameContext.jsx'
import { sfx } from '../lib/audio.js'
import { useNow } from '../lib/useNow.js'

const HeroScene = lazy(() => import('../components/HeroScene.jsx'))

const CLASSIFIEDS = [
  { to: '/bus', tag: 'Wanted', text: 'Bench for bus stop. Any condition. Roof a plus.' },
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

/** News from the Concepts page: before, during and after the meeting. */
function townStory(votes) {
  const news = townNews(votes)
  if (news.done) {
    return { title: news.lead.title, text: news.lead.body.join(' '), link: 'Read the full story', to: '/concepts#paper' }
  }
  if (news.decided) {
    const open = CONCEPTS.find(({ id }) => !votes[id])
    return {
      title: news.latest,
      text: `The council has decided ${news.decided} of ${news.total} proposals and is on a break. ${open.title} is up next.`,
      link: 'Go back to the meeting',
      to: `/concepts#${open.id}`,
    }
  }
  return {
    title: 'Town to vote on whether walking is allowed',
    text: `The council will hear ${news.total} proposals to fix the streets, and you get the only vote. Parking is plentiful.`,
    link: 'Attend the meeting',
    to: '/concepts',
  }
}

export default function Home() {
  const { state } = useGame()
  const now = useNow()
  const dailies = getDailies(now)
  const done = finishedToday(state, now)
  const left = dailies.filter(({ mode }) => !done[mode]).length
  const games = state.stats.gamesPlayed
  const story = leadStory({ games, feet: state.endless.bestDistance })
  const town = townStory(state.town.votes)
  const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' })

  const stores = [
    { to: '/play', look: 'endless', color: '#3B4252', name: 'Endless Stroad', note: 'Open 24 hours' },
    { to: '/play/errands', look: 'errand', color: '#E9DCC0', name: 'Errand Run', note: 'Parking in front, only' },
    { to: '/bus', look: 'bus', color: '#A9BDB4', name: 'Take the Bus', note: 'Every 40 minutes' },
    { to: '/challenges', look: 'daily', color: '#C9785F', name: 'Daily Challenge', note: left ? `${left} left today` : 'Sold out today' },
  ]

  return (
    <div className="mall-home">
      <h1 className="visually-hidden">Crossy Stroad</h1>
      <section className="mall">
        <Suspense fallback={null}>
          <HeroScene stores={stores} />
        </Suspense>
      </section>

      <Paper id="about">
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
            <h4>Today only</h4>
            <h3>{left ? 'Three challenges' : 'All three finished'}</h3>
            <ul className="paper-dailies">
              {dailies.map(({ mode, modeName, name }) => (
                <li key={mode} className={done[mode] ? 'is-done' : undefined}>
                  <Link to={`/daily/${mode}`} onClick={() => sfx.click()}>
                    {name}
                  </Link>
                  {done[mode] ? 'Finished' : modeName}
                </li>
              ))}
            </ul>
            <Link to="/challenges" className="paper-coupon" onClick={() => sfx.click()}>
              {left ? 'See the challenges' : 'New ones at midnight'}
            </Link>
          </div>
        </div>

        <div className="paper-hall">
          <div>
            <h4>Town meeting</h4>
            <h3>{town.title}</h3>
            <p>{town.text.replace('Tuesday', weekday)}</p>
          </div>
          <Link to={town.to} className="paper-coupon" onClick={() => sfx.click()}>
            {town.link}
          </Link>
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
      </Paper>
    </div>
  )
}
