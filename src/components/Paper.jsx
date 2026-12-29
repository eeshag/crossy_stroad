/** The local paper, lying in a driveway. */
export default function Paper({ id, long = false, children }) {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  return (
    <section className="driveway" id={id}>
      <article className={long ? 'paper is-long' : 'paper'}>
        <header className="paper-head">
          <p>Free in every driveway</p>
          <h2>The Suburban Times</h2>
          <p>{today}</p>
        </header>
        {children}
      </article>
    </section>
  )
}
