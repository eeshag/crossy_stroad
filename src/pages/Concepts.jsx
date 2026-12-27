import { CONCEPTS } from '../data/concepts.js'

function ConceptArt({ kind }) {
  return <div className={`concept-art art-${kind}`} aria-hidden="true" />
}

export default function Concepts() {
  return (
    <div className="page">
      <p className="eyebrow">Why the street feels like this</p>
      <h1>Urban Planning Concepts</h1>
      <p className="lede">Short notes on the design choices that turn a walk into a boss fight.</p>
      <div className="concept-list">
        {CONCEPTS.map((concept) => (
          <article key={concept.id} className="concept-card">
            <ConceptArt kind={concept.art} />
            <div>
              <h2>{concept.title}</h2>
              <h3>What it means</h3>
              <p>{concept.meaning}</p>
              <h3>How it appears in the game</h3>
              <p>{concept.inGame}</p>
              <h3>Why it matters</h3>
              <p>{concept.why}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
