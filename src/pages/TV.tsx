import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Maximize, Megaphone, Pause, Play, Trophy, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { allMatches, matchStatus, useLive } from '../lib/live'
import { sportColor } from '../lib/types'
import { champion, sideLabel, roundLabel, courtLabel, whenLabel } from '../lib/bracket'
import { fmt12 } from '../lib/time'
import { Avatar, AvatarStack, LogoTile, SportChip, SportIcon, Stars, Stripes } from '../components/brand'
import { LiveIndicator, StatusBadge, ViewersPill } from '../components/match'
import { Bracket } from '../components/Bracket'
import { GroupTables } from '../components/Groups'
import { ShoutoutOverlay, teamTitle, useShoutouts } from '../components/Shoutout'

const SLIDE_MS = 12000

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, set] = useState({ w: 1200, h: 600 })
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => set({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

function BigMatch({ sportId, matchId }: { sportId: string; matchId: string }) {
  const { state, clock } = useLive()
  const sport = state.sports.find((s) => s.id === sportId)!
  const m = sport.matches.find((x) => x.id === matchId)!
  const color = sportColor(sport.id)
  const side = (s: 'A' | 'B') => {
    const l = sideLabel(sport, s === 'A' ? m.sideA : m.sideB)
    return (
      <div className={`flex min-w-0 items-center gap-4 ${m.winner === s ? '' : m.winner ? 'opacity-50' : ''}`}>
        {l.team ? <AvatarStack names={l.team.players.slice(0, 3)} players={state.players} size={52} color={color} /> : <span className="h-[52px] w-[52px] rounded-full border-2 border-dashed border-white/20" />}
        <div className="min-w-0">
          <div className="truncate font-display text-[2.2vw] uppercase leading-none">{l.team ? l.team.name : l.label}</div>
          {l.team && sport.teamType === 'doubles' && <div className="truncate text-[1.1vw] text-soft">{l.team.players.join(' · ')}</div>}
        </div>
        {m.winner === s && <Trophy className="h-8 w-8 shrink-0 text-brand" />}
      </div>
    )
  }
  return (
    <div className="glass relative overflow-hidden rounded-3xl p-6">
      <span className="absolute inset-y-0 left-0 w-2" style={{ background: color }} />
      <div className="mb-4 flex items-center gap-3">
        <SportChip id={sport.id} name={sport.name} />
        <span className="truncate font-head text-[1vw] font-bold uppercase tracking-wider text-soft">{roundLabel(m)} · {courtLabel(m)}</span>
        <span className="ml-auto flex items-center gap-3">
          <span className="whitespace-nowrap font-display text-[1.6vw]">{whenLabel(m)}</span>
          <StatusBadge status={matchStatus(m, clock)} compact />
        </span>
      </div>
      <div className="space-y-3">
        {side('A')}
        <div className="flex items-center gap-3"><span className="font-display text-xl text-brand">VS</span><span className="h-px flex-1 bg-white/10" />{m.score && <span className="font-display text-2xl">{m.score}</span>}</div>
        {side('B')}
      </div>
    </div>
  )
}

/** Scrolling strip of the latest results along the bottom of the TV. */
function Ticker() {
  const { state } = useLive()
  const done = allMatches(state).filter(({ m }) => m.winner).reverse().slice(0, 12)
  if (!done.length) return null
  const items = (sfx: string) => done.map(({ sport, m }) => {
    const w = sideLabel(sport, m.winner === 'A' ? m.sideA : m.sideB)
    const l = sideLabel(sport, m.winner === 'A' ? m.sideB : m.sideA)
    return (
      <span key={m.id + sfx} className="flex shrink-0 items-center gap-3 px-8">
        <SportIcon id={sport.id} className="h-6 w-6" />
        <span className="font-head text-sm font-bold uppercase tracking-widest" style={{ color: sportColor(sport.id) }}>{roundLabel(m)}</span>
        <Trophy className="h-5 w-5 text-brand" />
        <span className="font-head text-xl font-extrabold">{teamTitle(w)}</span>
        <span className="text-soft">beat</span>
        <span className="text-xl text-soft">{teamTitle(l)}</span>
        {m.score && <span className="font-display text-xl">{m.score}</span>}
        <span className="ml-6 h-2 w-2 rounded-full bg-brand/60" />
      </span>
    )
  })
  const dur = Math.max(25, done.length * 8)
  return (
    <div className="relative z-10 mx-[2.5vw] mb-2 flex items-center overflow-hidden rounded-2xl glass">
      <span className="relative z-10 flex shrink-0 items-center gap-2 bg-brand px-5 py-2.5 font-head text-sm font-extrabold uppercase tracking-widest text-white">
        <Trophy className="h-4 w-4" /> Results
      </span>
      <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
        <motion.div className="flex w-max py-2" animate={{ x: ['0%', '-50%'] }} transition={{ duration: dur, ease: 'linear', repeat: Infinity }}>
          {items('a')}{items('b')}
        </motion.div>
      </div>
    </div>
  )
}

export function TV() {
  const { state, clock } = useLive()
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(() => localStorage.getItem('cg-tv-sound') !== 'off')
  const shouts = useShoutouts()
  const shouting = !!shouts.current
  const [ref, size] = useSize<HTMLDivElement>()
  const flat = allMatches(state)
  const live = flat.filter(({ m }) => matchStatus(m, clock) === 'live')
  const next = flat.filter(({ m }) => matchStatus(m, clock) === 'upcoming').slice(0, 6)
  const results = flat.filter(({ m }) => m.winner).slice(-8).reverse()

  const slides = useMemo(() => {
    const s: { key: string; title: string; kicker: string }[] = []
    s.push({ key: 'now', title: live.length ? 'Now playing' : 'Up next', kicker: live.length ? 'Live' : 'Coming up' })
    if (live.length) s.push({ key: 'next', title: 'Up next', kicker: 'Coming up' })
    for (const sp of state.sports) {
      if (sp.open) continue
      if (sp.matches.some((m) => m.group)) s.push({ key: 'groups:' + sp.id, title: `${sp.name} groups`, kicker: 'Group stage' })
      s.push({ key: 'bracket:' + sp.id, title: sp.matches.some((m) => m.group) ? `${sp.name} knockout` : sp.name, kicker: 'Knockout bracket' })
    }
    if (state.sports.some((sp) => sp.open)) s.push({ key: 'open', title: 'Open for all', kicker: 'Just turn up' })
    s.push({ key: 'results', title: results.length ? 'Results' : 'Champions', kicker: results.length ? 'Latest' : 'Glory' })
    return s
  }, [live.length, results.length, state.sports])

  useEffect(() => {
    if (paused || shouting) return
    const id = setInterval(() => setI((x) => (x + 1) % slides.length), SLIDE_MS)
    return () => clearInterval(id)
  }, [paused, shouting, slides.length])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((x) => (x + 1) % slides.length)
      if (e.key === 'ArrowLeft') setI((x) => (x - 1 + slides.length) % slides.length)
      if (e.key === ' ') setPaused((p) => !p)
      if (e.key === 'w' || e.key === 'W') shouts.replay()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [slides.length, shouts])
  const slide = slides[i % slides.length]
  const timeNow = new Date(clock.now).toLocaleTimeString('en-US', { timeZone: state.event.timezone, hour: 'numeric', minute: '2-digit' })

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden">
      <div className="beam" />
      <Stars count={80} />
      <header className="relative z-10 flex items-center gap-5 px-[2.5vw] pt-[2vh]">
        <LogoTile size={72} />
        <div>
          <div className="font-head text-[1vw] font-extrabold uppercase tracking-[0.3em] text-brand">Care Guide Sports Day 2026</div>
          <AnimatePresence mode="wait">
            <motion.div key={slide.key} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} className="flex items-center gap-3 font-display text-[3.6vw] uppercase leading-none">
              {(slide.key.startsWith('bracket:') || slide.key.startsWith('groups:')) && <SportIcon id={slide.key.split(':')[1]} className="h-[3vw] w-[3vw] text-brand" />}
              {slide.title}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="ml-auto flex items-center gap-4">
          <ViewersPill big detail />
          <LiveIndicator />
          <div className="font-display text-[3vw] tabular-nums">{timeNow}</div>
          <div className="flex gap-1 opacity-30 transition hover:opacity-100">
            <button className="glass grid h-10 w-10 place-items-center rounded-xl" onClick={shouts.replay} aria-label="Replay last winner shoutout" title="Replay last winner (W)"><Megaphone className="h-4 w-4" /></button>
            <button className="glass grid h-10 w-10 place-items-center rounded-xl" onClick={() => setSound((v) => { localStorage.setItem('cg-tv-sound', v ? 'off' : 'on'); return !v })} aria-label={sound ? 'Mute' : 'Sound on'}>{sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
            <button className="glass grid h-10 w-10 place-items-center rounded-xl" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play' : 'Pause'}>{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</button>
            <button className="glass grid h-10 w-10 place-items-center rounded-xl" onClick={() => document.documentElement.requestFullscreen?.()} aria-label="Full screen"><Maximize className="h-4 w-4" /></button>
            <Link to="/" className="glass grid h-10 w-10 place-items-center rounded-xl" aria-label="Exit"><X className="h-4 w-4" /></Link>
          </div>
        </div>
      </header>
      <div ref={ref} className="relative z-10 mx-[2.5vw] my-[2vh] flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div key={slide.key} initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.5 }} className="absolute inset-0">
            {(slide.key === 'now' || slide.key === 'next') && (
              <div className="grid h-full auto-rows-min grid-cols-2 gap-5 xl:grid-cols-3">
                {(slide.key === 'now' && live.length ? live : next).slice(0, 6).map(({ sport, m }) => <BigMatch key={m.id} sportId={sport.id} matchId={m.id} />)}
                {!live.length && !next.length && <div className="col-span-full grid place-items-center font-display text-5xl text-soft">That is a wrap!</div>}
              </div>
            )}
            {slide.key === 'open' && (
              <div className="grid h-full grid-cols-2 place-content-center gap-8 px-[4vw]">
                {state.sports.filter((sp) => sp.open).map((sp) => (
                  <div key={sp.id} className="glass relative flex flex-col items-center justify-center overflow-hidden rounded-3xl p-[3vw] text-center">
                    <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 0%, ${sportColor(sp.id)}55, transparent 65%)` }} />
                    <motion.div animate={{ y: [0, -12, 0], rotate: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }} style={{ color: sportColor(sp.id) }} className="relative"><SportIcon id={sp.id} className="h-[7vw] w-[7vw] drop-shadow-[0_0_30px_currentColor]" /></motion.div>
                    <div className="relative mt-[2vh] font-display text-[4vw] uppercase leading-none">{sp.name}</div>
                    <div className="relative mt-[1vh] font-display text-[3vw] uppercase leading-none text-brand">Open for all</div>
                    <div className="relative mt-[2vh] text-[1.3vw] text-soft">Anyone can play · any time · {sp.venue}</div>
                  </div>
                ))}
              </div>
            )}
            {slide.key.startsWith('groups:') && (() => {
              const sp = state.sports.find((s) => s.id === slide.key.split(':')[1])
              return sp ? <div className="h-full overflow-hidden"><GroupTables sport={sp} tv /></div> : null
            })()}
            {slide.key.startsWith('bracket:') && (() => {
              const sp = state.sports.find((s) => s.id === slide.key.split(':')[1])
              return sp ? <div className="glass h-full rounded-3xl p-5"><Bracket sport={sp} fit={{ w: size.w - 40, h: size.h - 60 }} /></div> : null
            })()}
            {slide.key === 'results' && (
              results.length ? (
                <div className="grid h-full auto-rows-min grid-cols-2 gap-5 xl:grid-cols-4">
                  {results.map(({ sport, m }) => <BigMatch key={m.id} sportId={sport.id} matchId={m.id} />)}
                </div>
              ) : (
                <div className="grid h-full grid-flow-col auto-cols-fr gap-5">
                  {state.sports.filter((s) => !s.open).map((s) => {
                    const t = champion(s)
                    return (
                      <div key={s.id} className="glass flex flex-col items-center justify-center rounded-3xl p-6 text-center">
                        <Trophy className={`h-20 w-20 ${t ? 'text-brand' : 'text-white/20'}`} />
                        <SportChip id={s.id} name={s.name} />
                        <div className="mt-3 font-display text-3xl uppercase">{t ? t.name : 'To be decided'}</div>
                        {t && <div className="mt-3 flex -space-x-2">{t.players.map((p) => <Avatar key={p} name={p} photo={state.players[p]?.photo} size={44} color="#F58C45" />)}</div>}
                      </div>
                    )
                  })}
                </div>
              )
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <Ticker />
      <div className="relative z-10 flex gap-1.5 px-[2.5vw] pb-3">
        {slides.map((s, k) => (
          <button key={s.key} onClick={() => setI(k)} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10" aria-label={s.title}>
            {k === i % slides.length && <motion.span key={i + String(paused)} className="block h-full bg-brand" initial={{ width: '0%' }} animate={{ width: paused ? '0%' : '100%' }} transition={{ duration: SLIDE_MS / 1000, ease: 'linear' }} />}
          </button>
        ))}
      </div>
      <Stripes moving />
      <ShoutoutOverlay shout={shouts.current} pending={shouts.pending} sound={sound} onDone={shouts.done} />
    </div>
  )
}
