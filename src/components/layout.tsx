import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Link, NavLink } from 'react-router-dom'
import { CalendarClock, Menu, Monitor, Network, Search, ShieldCheck, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { LogoTile, Stars, Stripes } from './brand'
import { LiveIndicator, ViewersPill } from './match'
import { useLive } from '../lib/live'
import { longDate } from '../lib/time'

const links = [
  { to: '/#schedule', label: 'Schedule', icon: CalendarClock },
  { to: '/#teams', label: 'Teams', icon: Users },
  { to: '/#brackets', label: 'Brackets', icon: Network },
  { to: '/#find', label: 'My matches', icon: Search },
]

export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function Header() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const go = (to: string) => {
    setOpen(false)
    const id = to.split('#')[1]
    if (location.hash.replace(/^#/, '').split('?')[0] !== '/') {
      location.hash = '/'
      setTimeout(() => scrollToId(id), 450)
    } else scrollToId(id)
  }
  return (
    <header className={`sticky top-0 z-40 transition-all no-print ${scrolled ? 'py-2' : 'py-3'}`}>
      <div className={`mx-auto flex max-w-7xl items-center gap-3 rounded-2xl px-3 py-2 transition-all sm:px-4 ${scrolled ? 'glass-strong mx-2 sm:mx-auto' : ''}`}>
        <Link to="/" className="flex items-center gap-3" aria-label="Home">
          <LogoTile size={40} />
          <div className="leading-tight">
            <div className="font-head text-[11px] font-extrabold uppercase tracking-[0.22em] text-brand">Care Guide</div>
            <div className="font-display text-lg uppercase leading-none">Sports Day 2026</div>
          </div>
        </Link>
        <nav className="ml-6 hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <button key={l.to} onClick={() => go(l.to)} className="rounded-xl px-3 py-2 font-head text-sm font-bold text-soft transition hover:bg-white/8 hover:text-white">
              {l.label}
            </button>
          ))}
          <NavLink to="/tv" className="rounded-xl px-3 py-2 font-head text-sm font-bold text-soft transition hover:bg-white/8 hover:text-white">TV mode</NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ViewersPill />
          <span className="hidden sm:inline-flex"><LiveIndicator /></span>
          <button className="glass grid h-10 w-10 place-items-center rounded-xl lg:hidden" aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="glass-strong mx-3 mt-2 rounded-2xl p-2 lg:hidden">
            {links.map((l) => (
              <button key={l.to} onClick={() => go(l.to)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left font-head font-bold hover:bg-white/8">
                <l.icon className="h-5 w-5 text-brand" /> {l.label}
              </button>
            ))}
            <Link to="/tv" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 font-head font-bold hover:bg-white/8">
              <Monitor className="h-5 w-5 text-brand" /> TV mode
            </Link>
            <div className="px-3 py-2"><LiveIndicator /></div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

export function Footer() {
  const { state } = useLive()
  return (
    <footer className="relative mt-20 overflow-hidden no-print">
      <Stripes large moving />
      <div className="relative bg-[#070e22]/80">
        <Stars count={30} seed={3} />
        <div className="relative mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-12 text-center sm:flex-row sm:text-left">
          <LogoTile size={72} />
          <div>
            <div className="font-display text-2xl uppercase">{state.event.name}</div>
            <div className="text-sm text-soft">{longDate(state.event.date)} · {state.event.venue}</div>
            <div className="mt-1 text-xs text-soft/70">Made with care by the Care Guide team</div>
            <div className="mt-3"><ViewersPill detail /></div>
          </div>
          <Link to="/admin" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-soft/80 hover:bg-white/8 hover:text-white sm:ml-auto">
            <ShieldCheck className="h-4 w-4" /> Admin
          </Link>
        </div>
      </div>
    </footer>
  )
}

/** Branded intro: once per visitor, skipped under reduced motion. */
export function Intro() {
  const reduce = useReducedMotion()
  const [show, setShow] = useState(() => {
    try { return !localStorage.getItem('cg-intro-seen') } catch { return false }
  })
  useEffect(() => {
    if (!show) return
    if (reduce) { setShow(false); return }
    const t = setTimeout(() => {
      setShow(false)
      try { localStorage.setItem('cg-intro-seen', '1') } catch { /* ignore */ }
    }, 1700)
    return () => clearTimeout(t)
  }, [show, reduce])
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-ground"
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45 }}
          onClick={() => setShow(false)}
        >
          <Stars count={70} />
          <div className="beam" />
          <div className="relative flex flex-col items-center">
            <motion.div initial={{ scale: 0.2, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
              <LogoTile size={132} />
            </motion.div>
            <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 160, damping: 18 }} className="mt-6 text-center">
              <div className="font-head text-xs font-extrabold uppercase tracking-[0.35em] text-brand">Care Guide</div>
              <div className="font-display text-5xl uppercase sm:text-6xl">Sports Day 2026</div>
            </motion.div>
            <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.8, duration: 0.7 }} className="mt-6 h-1.5 w-56 origin-left overflow-hidden rounded-full">
              <Stripes className="h-full" moving />
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <Header />
      <main className="relative">{children}</main>
      <Footer />
    </div>
  )
}
