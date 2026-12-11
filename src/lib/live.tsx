import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppState, Match, Sport } from './types'
import type { LiveMeta } from './store'
import { seedState } from './seed'
import { maskTba } from './tba'
import { computeClock, demoNow, toMin, type Clock } from './time'

interface LiveCtx {
  /** what the public sees (sports marked "to be announced" are masked) */
  state: AppState
  /** the real data, for the admin console */
  rawState: AppState
  meta: LiveMeta & { loaded: boolean; online: boolean }
  clock: Clock
}

const Ctx = createContext<LiveCtx | null>(null)

export function LiveProvider({ children, override }: { children: ReactNode; override?: AppState }) {
  const [state, setState] = useState<AppState>(() => seedState())
  const [meta, setMeta] = useState<LiveMeta & { loaded: boolean }>({ source: 'local', fromCache: true, updatedAt: Date.now(), unseeded: false, loaded: false })
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [now, setNow] = useState(() => Date.now())

  // Firestore is big, so it is loaded after first paint (the loader shows meanwhile).
  useEffect(() => {
    let un: (() => void) | undefined
    let dead = false
    import('./store').then((m) => {
      if (dead) return
      un = m.subscribeLive((s, mt) => { setState(s); setMeta({ ...mt, loaded: true }) })
    })
    // never block the page for long: after 4 s show what we have (seed / offline cache)
    const t = setTimeout(() => setMeta((m) => (m.loaded ? m : { ...m, loaded: true, fromCache: true, source: import.meta.env.VITE_FIREBASE_API_KEY ? 'firebase' : 'local' })), 4000)
    return () => { dead = true; un?.(); clearTimeout(t) }
  }, [])
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  // demo clock (?at=HH:MM) starts at that time and runs forward in real time
  const demoStart = useMemo(() => ({ at: demoNow(state.event.date, state.event.timezone), real: Date.now() }), [state.event.date, state.event.timezone])
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const effectiveNow = demoStart.at ? demoStart.at + (now - demoStart.real) : now
  const shown = override ?? state
  const masked = useMemo(() => maskTba(shown), [shown])
  const clock = computeClock(effectiveNow, shown.event)
  return <Ctx.Provider value={{ state: masked, rawState: shown, meta: { ...meta, online }, clock }}>{children}</Ctx.Provider>
}

/** Use inside Admin preview to render the View with a draft state. */
export function StaticProvider({ state, children }: { state: AppState; children: ReactNode }) {
  const parent = useContext(Ctx)
  const value = useMemo<LiveCtx>(() => ({
    state: maskTba(state),
    rawState: state,
    meta: parent?.meta ?? { source: 'local', fromCache: false, updatedAt: Date.now(), unseeded: false, loaded: true, online: true },
    clock: parent?.clock ?? computeClock(Date.now(), state.event),
  }), [state, parent])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useLive() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useLive outside LiveProvider')
  return c
}

export type Status = 'upcoming' | 'live' | 'done'

export function matchStatus(m: Match, clock: Clock): Status {
  if (m.winner) return 'done'
  if (m.seq) return clock.phase === 'live' && m.onCourt ? 'live' : clock.phase === 'after' ? 'done' : 'upcoming'
  if (!clock.isEventDay) return clock.phase === 'after' ? 'done' : 'upcoming'
  const t = clock.minuteOfDay
  if (t >= toMin(m.start) && t < toMin(m.end)) return 'live'
  if (t >= toMin(m.end)) return 'done'
  return 'upcoming'
}

export interface FlatMatch { sport: Sport; m: Match }
export function allMatches(state: AppState): FlatMatch[] {
  return state.sports
    .flatMap((sport) => sport.matches.map((m) => ({ sport, m })))
    .sort((a, b) => toMin(a.m.start) - toMin(b.m.start) || a.m.court.localeCompare(b.m.court))
}
