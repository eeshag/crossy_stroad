import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <strong>CROSSY STROAD</strong>
        <p>One pedestrian. Infinite traffic. Absolutely no sidewalks.</p>
      </div>
      <div className="footer-links">
        <a href="/#about">About</a>
        <Link to="/concepts">Urban Planning Concepts</Link>
        <Link to="/modes">Game Modes</Link>
      </div>
    </footer>
  )
}
