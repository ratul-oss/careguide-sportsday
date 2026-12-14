import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { LiveProvider, useLive } from './lib/live'
import { LogoTile } from './components/brand'
import { Home, NotFound, PlayerPage, SportPage, TeamPage } from './pages/View'
import { lazy, Suspense, useEffect, useState } from 'react'
import { ClosedPage } from './components/Closed'
import { signIn, watchUser, type AdminUser } from './lib/store'
import { Intro } from './components/layout'

const TV = lazy(() => import('./pages/TV').then((m) => ({ default: m.TV })))
const PrintView = lazy(() => import('./pages/Print').then((m) => ({ default: m.PrintView })))
const AdminPage = lazy(() => import('./admin/Admin').then((m) => ({ default: m.AdminPage })))

function Loading() {
  return <div className="grid min-h-dvh place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" /></div>
}

/** Branded loading screen until the first live data arrives. */
function Ready({ children }: { children: React.ReactNode }) {
  const { meta } = useLive()
  if (meta.loaded) return <>{children}</>
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-5">
        <div className="animate-pulse"><LogoTile size={96} /></div>
        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/10"><div className="stripes stripes-move h-full" /></div>
      </div>
    </div>
  )
}

/**
 * Event over: every link shows the closed page. On the admin link, a signed-in admin still gets the
 * panel (with a "Reopen site" button); everyone else sees the closed page with a sign-in button.
 */
function ClosedGate({ children }: { children: React.ReactNode }) {
  const { state } = useLive()
  const { pathname } = useLocation()
  const closed = !!state.event.closed
  const isAdminLink = pathname === '/admin'
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => (closed && isAdminLink ? watchUser((u, l) => { setUser(u); setLoading(l) }) : undefined), [closed, isAdminLink])
  if (!closed) return <>{children}</>
  if (isAdminLink) {
    if (loading) return <Loading />
    if (user?.role) return <>{children}</>
    return <ClosedPage state={state} onSignIn={() => { signIn().catch(() => {}) }} />
  }
  return <ClosedPage state={state} tv={pathname === '/tv'} />
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LiveProvider>
        <HashRouter>
          <Intro />
          <Ready>
          <ClosedGate>
          <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/sport/:id" element={<SportPage />} />
            <Route path="/team/:sportId/:teamId" element={<TeamPage />} />
            <Route path="/player/:name" element={<PlayerPage />} />
            <Route path="/tv" element={<TV />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/print" element={<PrintView />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          </ClosedGate>
          </Ready>
        </HashRouter>
      </LiveProvider>
    </MotionConfig>
  )
}
