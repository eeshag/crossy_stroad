import { lazy, Suspense, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import TownPaper from '../components/TownPaper.jsx'
import { useGame } from '../context/GameContext.jsx'
import { CONCEPTS } from '../data/concepts.js'
import { STREETS } from '../data/streets.js'
import { townNews } from '../data/townNews.js'
import { sfx } from '../lib/audio.js'

const Diorama = lazy(() => import('../components/Diorama.jsx'))

function Report({ concept, report }) {
  if (!report) return null
  const { goal } = STREETS[concept.id]
  return (
    <p className="hearing-report">
      {report.busSeconds ? (
        <>
          A bus every <strong>{report.busSeconds} seconds</strong>
        </>
      ) : (
        <>
          Walk to {goal}: <strong>{report.feet} ft</strong>
        </>
      )}
      {report.hits > 0 && (
        <span>
          Hit by a car {report.hits === 1 ? 'once' : `${report.hits} times`} so far
        </span>
      )}
    </p>
  )
}

export default function Concepts() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const { state, castVote, clearVotes } = useGame()
  const { votes } = state.town
  const news = townNews(votes)
  const [report, setReport] = useState(null)
  const found = CONCEPTS.findIndex((concept) => `#${concept.id}` === hash)
  const index = Math.max(0, found)
  const concept = CONCEPTS[index]
  // The next one still to be decided, or just the next one.
  const upcoming = [...CONCEPTS.slice(index + 1), ...CONCEPTS.slice(0, index)]
  const next = upcoming.find(({ id }) => !votes[id]) ?? upcoming[0]
  const vote = votes[concept.id]

  const turnPage = () => {
    sfx.click()
    window.scrollTo({ top: 0 })
  }

  const cast = (choice) => {
    if (choice === 'approved') sfx.start()
    else sfx.bump()
    castVote(concept.id, choice)
  }

  if (hash === '#paper' && news.done) {
    const restart = () => {
      clearVotes()
      navigate('/concepts')
      turnPage()
    }
    return <TownPaper news={news} votes={votes} onRestart={restart} />
  }

  return (
    <>
      <div className="hearing">
        <section className="hearing-model">
          <Suspense fallback={null}>
            <Diorama id={concept.id} proposed={vote === 'approved'} onReport={setReport} />
          </Suspense>
          <Report concept={concept} report={report} />
        </section>

        <article className="notice">
          <p className="notice-head">Notice of public hearing</p>
          <div className="notice-body">
            <h1>{concept.title}</h1>
            <p>{concept.meaning}</p>
            <p>{concept.why}</p>
            <p>
              <strong>In the game:</strong> {concept.inGame}
            </p>

            <div className="proposal">
              <h2>Proposal: {concept.proposal}</h2>
              <div className="proposal-votes">
                <button type="button" aria-pressed={vote === 'approved'} onClick={() => cast('approved')}>
                  Approve
                </button>
                <button type="button" aria-pressed={vote === 'denied'} onClick={() => cast('denied')}>
                  Deny
                </button>
              </div>
              <p aria-live="polite">
                {vote === 'approved' && concept.approved}
                {vote === 'denied' && 'Denied after four hours of comments about parking. Nothing changes.'}
              </p>
            </div>
            {news.done ? (
              <Link to="#paper" className="notice-paper" onClick={turnPage}>
                The meeting is over. Read the paper
              </Link>
            ) : (
              <Link to={`#${next.id}`} className="notice-next" onClick={turnPage}>
                Next item: {next.title}
              </Link>
            )}
          </div>
        </article>
      </div>

      <nav className="agenda" aria-label="Concepts">
        <h2>Tonight&apos;s agenda</h2>
        <p>
          {news.done ? (
            <Link to="#paper" onClick={turnPage}>
              Read about it in The Suburban Times
            </Link>
          ) : (
            `${news.decided} of ${news.total} decided. Vote on all of them to make the paper.`
          )}
        </p>
        <ol>
          {CONCEPTS.map(({ id, title }) => (
            <li key={id}>
              <Link to={`#${id}`} aria-current={id === concept.id ? 'true' : undefined} onClick={turnPage}>
                {title}
                {votes[id] && <em className={`is-${votes[id]}`}>{votes[id]}</em>}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
    </>
  )
}
