import { useLayoutEffect } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import AchievementToast from './AchievementToast.jsx'
import Footer from './Footer.jsx'
import Nav from './Nav.jsx'

/** Opens each page at the top, or at the part of it that the link names. */
function useFreshScroll() {
  const { pathname, hash } = useLocation()
  const arrival = useNavigationType()
  useLayoutEffect(() => {
    // Going back or reloading: the browser returns to where you were.
    if (arrival === 'POP') return
    const part = hash && document.getElementById(hash.slice(1))
    if (part) part.scrollIntoView()
    else window.scrollTo(0, 0)
    // Only when the page changes: Concepts turns its own pages by hash.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])
}

export default function Layout() {
  useFreshScroll()
  const location = useLocation()
  const playing = location.pathname.startsWith('/play') || location.pathname.startsWith('/race') || location.pathname.startsWith('/bus') || location.pathname.startsWith('/daily/') || location.pathname.startsWith('/challenges/')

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
