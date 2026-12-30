import { Link } from 'react-router-dom'
import { effectOf, townTotals } from '../data/townEffects.js'
import Paper from './Paper.jsx'

function Effect({ vote, effect }) {
  const { label, was, now, could } = effect
  if (vote === 'approved') {
    return (
      <p className="paper-fact">
        {label}: was {was}, <strong>now {now}</strong>
      </p>
    )
  }
  return (
    <p className="paper-fact">
      {label}: <strong>still {now}</strong>, could have been {could}
    </p>
  )
}

function Stories({ title, stories }) {
  if (!stories.length) return null
  return (
    <section className="paper-town">
      <h3>{title}</h3>
      <ul>
        {stories.map(({ id, concept, vote, title: headline }) => {
          const effect = effectOf(id, vote)
          return (
            <li key={id}>
              <Link to={`#${id}`} onClick={() => window.scrollTo({ top: 0 })}>
                {concept}
              </Link>
              <h4>{headline}</h4>
              <p>{effect.detail}</p>
              <Effect vote={vote} effect={effect} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** How the walks in town changed, in one sentence. */
function summary({ was, now }) {
  const feet = `${now.feet.toLocaleString()} feet`
  if (now.feet === was.feet) return `The walks people take every day still add up to ${feet}.`
  const change = now.feet < was.feet ? 'down' : 'up'
  return `The walks people take every day now add up to ${feet}, ${change} from ${was.feet.toLocaleString()}.`
}

/** The paper after every item on the agenda has been voted on. */
export default function TownPaper({ news, votes, onRestart }) {
  const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const totals = townTotals(votes)
  const passed = news.stories.filter(({ vote }) => vote === 'approved')
  const failed = news.stories.filter(({ vote }) => vote === 'denied')
  return (
    <>
      <h1 className="visually-hidden">Results of the town meeting</h1>
      <Paper long>
        <div className="paper-body">
          <div className="paper-lead">
            <h3>{news.lead.title}</h3>
            <div className="paper-columns">
              {[...news.lead.body, summary(totals)].map((line) => (
                <p key={line}>{line.replace('Tuesday', weekday)}</p>
              ))}
            </div>
          </div>

          <div className="paper-side">
            <h4>The town on foot</h4>
            <table>
              <thead>
                <tr>
                  <td />
                  <th scope="col">Before</th>
                  <th scope="col">Now</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Feet to walk</th>
                  <td>{totals.was.feet.toLocaleString()}</td>
                  <td>{totals.now.feet.toLocaleString()}</td>
                </tr>
                <tr>
                  <th scope="row">Lanes to cross</th>
                  <td>{totals.was.lanes}</td>
                  <td>{totals.now.lanes}</td>
                </tr>
              </tbody>
            </table>
            <h4>Weather</h4>
            <p>
              {votes.walkability === 'approved'
                ? 'Sunny, with shade under the new trees.'
                : 'Sunny. No shade, by order of the council.'}
            </p>
          </div>
        </div>

        <Stories title={`Approved: what changed (${passed.length})`} stories={passed} />
        <Stories title={`Denied: what stayed the same (${failed.length})`} stories={failed} />

        <div className="paper-end">
          <Link to={news.walkable ? '/challenges/walkable-utopia' : '/modes'} className="paper-coupon">
            Go for a walk
          </Link>
          <button type="button" className="paper-coupon" onClick={onRestart}>
            Hold the meeting again
          </button>
        </div>
      </Paper>
    </>
  )
}
