import { Outlet, useLocation } from 'react-router-dom'
import AchievementToast from './AchievementToast.jsx'
import Footer from './Footer.jsx'
import Nav from './Nav.jsx'

export default function Layout() {
  const location = useLocation()
  const playing = location.pathname.startsWith('/play') || location.pathname.startsWith('/somewhere/') || location.pathname.startsWith('/challenges/')

  return (
    <div className={`app-shell ${playing ? 'is-playing' : ''}`}>
      <Nav compact={playing} />
      <main className="page-transition" key={location.pathname}>
        <Outlet />
      </main>
      {!playing && <Footer />}
      <AchievementToast />
    </div>
  )
}
