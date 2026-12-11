import { HashRouter, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { LiveProvider, useLive } from './lib/live'
import { LogoTile } from './components/brand'
import { Home, NotFound, PlayerPage, SportPage, TeamPage } from './pages/View'
import { lazy, Suspense } from 'react'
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

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <LiveProvider>
        <HashRouter>
          <Intro />
          <Ready>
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
          </Ready>
        </HashRouter>
      </LiveProvider>
    </MotionConfig>
  )
}
