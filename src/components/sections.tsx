import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, Clock3, Crosshair, MapPin, Radio, Search, Timer, Trophy, Users, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import type { AppState, Sport } from '../lib/types'
import { sportColor } from '../lib/types'
import { champion, finalOf, hasBye, possibleTeams, teamPath, matchById, roundLabel, courtLabel, whenLabel } from '../lib/bracket'
import { eventInstant, fmt12, humanDuration, longDate, toMin } from '../lib/time'
import { allMatches, matchStatus, useLive, type FlatMatch } from '../lib/live'
import { Avatar, AvatarStack, LogoTile, SectionTitle, SportChip, SportIcon, Stars, Stripes, lighten } from './brand'
import { MatchCard, StatusBadge, ViewersTile } from './match'
import { GroupTables } from './Groups'
import { Bracket } from './Bracket'

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

function useCountdown(target: number, now: number) {
  const d = Math.max(0, target - now)
  return { days: Math.floor(d / 864e5), hours: Math.floor(d / 36e5) % 24, mins: Math.floor(d / 6e4) % 60, secs: Math.floor(d / 1e3) % 60 }
}

export function Hero() {
  const { state, clock } = useLive()
  const ev = state.event
  const start = eventInstant(ev.date, ev.dayStart, ev.timezone)
  const cd = useCountdown(start, clock.now)
  const flat = allMatches(state)
  const live = flat.filter(({ m }) => matchStatus(m, clock) === 'live')
  const next = flat.filter(({ m }) => matchStatus(m, clock) === 'upcoming').slice(0, 3)
  const totalPlayers = Object.keys(state.players).length
  const totalMatches = flat.length

  return (
    <section className="relative overflow-hidden">
      <div className="beam" />
      <Stars count={60} />
      <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-8 sm:pt-14">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-2">
          <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold text-soft">
            <CalendarDays className="h-3.5 w-3.5 text-brand" /> {longDate(ev.date)}
          </span>
          <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold text-soft">
            <MapPin className="h-3.5 w-3.5 text-brand" /> {ev.venue}
          </span>
        </motion.div>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-8 font-head text-sm font-extrabold uppercase tracking-[0.35em] text-brand">
          Care Guide presents
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18, type: 'spring', stiffness: 120, damping: 16 }} className="font-display text-[15vw] uppercase leading-[0.88] sm:text-8xl lg:text-[9.5rem]">
          Sports Day <span className="text-gradient-brand">2026</span>
        </motion.h1>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="mt-5 flex flex-wrap gap-2">
          {state.sports.map((s) => (
            <Link key={s.id} to={`/sport/${s.id}`} className="transition hover:scale-105"><SportChip id={s.id} name={s.name} /></Link>
          ))}
        </motion.div>

        <div className="mt-10 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          {clock.phase === 'before' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="glass-strong rounded-3xl p-5 sm:p-7">
              <div className="flex items-center gap-2 font-head text-xs font-extrabold uppercase tracking-[0.25em] text-soft">
                <Timer className="h-4 w-4 text-brand" /> Kick-off in
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-4">
                {([['Days', cd.days], ['Hours', cd.hours], ['Min', cd.mins], ['Sec', cd.secs]] as const).map(([l, v]) => (
                  <div key={l} className="rounded-2xl bg-white/5 p-2 text-center ring-1 ring-white/10 sm:p-4">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.div key={v} initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }} className="font-display text-4xl tabular-nums sm:text-6xl">
                        {String(v).padStart(2, '0')}
                      </motion.div>
                    </AnimatePresence>
                    <div className="mt-1 font-head text-[10px] font-bold uppercase tracking-widest text-soft sm:text-xs">{l}</div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-sm text-soft">Gates open {fmt12(ev.dayStart)} · first serve {fmt12(ev.firstMatch)} · prize-giving {fmt12(ev.closing)} (Dhaka time)</p>
            </motion.div>
          )}
          {clock.phase === 'live' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-3xl p-5 sm:p-7">
              <div className="flex items-center gap-3">
                <span className="live-dot" />
                <span className="font-display text-4xl uppercase">Live now</span>
              </div>
              <div className="mt-4 grid gap-3">
                {live.length ? live.map(({ sport, m }) => <MatchCard key={m.id} sport={sport} m={m} showPlayers={false} />) : (
                  <p className="text-soft">Between matches. Up next:</p>
                )}
                {!live.length && next.map(({ sport, m }) => <MatchCard key={m.id} sport={sport} m={m} showPlayers={false} />)}
              </div>
            </motion.div>
          )}
          {clock.phase === 'after' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-strong flex flex-col justify-center rounded-3xl p-7">
              <Trophy className="h-12 w-12 text-brand" />
              <div className="mt-3 font-display text-5xl uppercase">Full time</div>
              <a href="#champions" onClick={(e) => { e.preventDefault(); document.getElementById('champions')?.scrollIntoView({ behavior: 'smooth' }) }} className="mt-3 inline-flex items-center gap-2 font-head font-bold text-brand">
                See the champions <ArrowRight className="h-4 w-4" />
              </a>
            </motion.div>
          )}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="grid grid-cols-2 gap-3 self-start">
            {[
              { n: totalPlayers, l: 'players', icon: Users },
              { n: state.sports.length, l: 'sports', icon: Crosshair },
              { n: totalMatches, l: 'matches', icon: Radio },
              { n: fmt12(ev.closing).replace(' ', ''), l: 'prize-giving', icon: Trophy },
            ].map((s, i) => (
              <motion.div key={s.l} whileHover={{ y: -4, rotate: i % 2 ? 1 : -1 }} className="glass rounded-2xl p-4">
                <s.icon className="h-5 w-5 text-brand" />
                <div className="mt-2 font-display text-4xl">{s.n}</div>
                <div className="text-sm text-soft">{s.l}</div>
              </motion.div>
            ))}
            <ViewersTile />
          </motion.div>
        </div>
      </div>
      <Stripes moving />
    </section>
  )
}

// ---------------------------------------------------------------------------
// Sport tabs
// ---------------------------------------------------------------------------

export function SportTabs({ value, onChange, sports }: { value: string; onChange: (v: string) => void; sports: Sport[] }) {
  const tabs = [{ id: 'ALL', name: 'All sports' }, ...sports.map((s) => ({ id: s.id, name: s.name }))]
  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4">
      <div className="glass inline-flex gap-1 rounded-2xl p-1.5" role="tablist">
        {tabs.map((t) => {
          const on = value === t.id
          return (
            <button key={t.id} role="tab" aria-selected={on} onClick={() => onChange(t.id)} className={`relative flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 font-head text-sm font-bold transition ${on ? 'text-white' : 'text-soft hover:text-white'}`}>
              {on && <motion.span layoutId="sport-tab" className="absolute inset-0 rounded-xl bg-white/12 ring-1 ring-white/15" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              {on && <motion.span layoutId="sport-tab-line" className="absolute inset-x-3 -bottom-[3px] h-[3px] rounded-full" style={{ background: t.id === 'ALL' ? '#F58C45' : sportColor(t.id) }} />}
              <span className="relative">{t.id !== 'ALL' ? <SportIcon id={t.id} className="h-4 w-4" /> : <Crosshair className="h-4 w-4" />}</span>
              <span className="relative">{t.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Order of play (timeline)
// ---------------------------------------------------------------------------

export function OrderOfPlay({ filter }: { filter: string }) {
  const { state, clock } = useLive()
  const flat = allMatches(state).filter(({ sport }) => filter === 'ALL' || sport.id === filter)
  const groups = useMemo(() => {
    const g = new Map<string, FlatMatch[]>()
    for (const f of flat) {
      // sports played in order are grouped two by two (one per court): "Match 1–2"
      const k = f.m.seq ? `seq:${f.sport.id}:${Math.floor(((f.m.no ?? 1) - 1) / Math.max(1, f.sport.courts.length))}` : f.m.start
      if (!g.has(k)) g.set(k, [])
      g.get(k)!.push(f)
    }
    return [...g.entries()]
  }, [flat])
  const nowRef = useRef<HTMLDivElement>(null)
  const firstActive = groups.findIndex(([, list]) => list.some(({ m }) => matchStatus(m, clock) !== 'done'))
  return (
    <div className="relative">
      {clock.phase === 'live' && (
        <button onClick={() => nowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="glass-strong fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-head text-sm font-bold shadow-xl no-print">
          <span className="live-dot" /> Jump to now
        </button>
      )}
      <div className="absolute bottom-0 left-[4.6rem] top-2 hidden w-px bg-gradient-to-b from-brand/70 via-white/15 to-transparent sm:block" />
      <div className="space-y-6">
        {groups.map(([time, list], gi) => {
          const anyLive = list.some(({ m }) => matchStatus(m, clock) === 'live')
          const allDone = list.every(({ m }) => matchStatus(m, clock) === 'done')
          return (
            <div key={time} ref={gi === firstActive ? nowRef : undefined} className="grid gap-3 sm:grid-cols-[6.5rem_1fr] sm:gap-6">
              <motion.div initial={{ opacity: 0, x: -14 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="relative flex items-baseline gap-2 sm:block sm:text-right">
                <span className={`hidden sm:absolute sm:-right-[1.85rem] sm:top-3 sm:block h-3 w-3 rounded-full ring-4 ring-ground ${anyLive ? 'bg-live shadow-[0_0_14px_#ff4d5e]' : allDone ? 'bg-white/30' : 'bg-brand'}`} />
                {time.startsWith('seq:') ? (() => {
                  const nos = list.map(({ m }) => m.no ?? 0)
                  const lo = Math.min(...nos), hi = Math.max(...nos)
                  return (
                    <>
                      <div className={`font-display text-4xl leading-none tabular-nums sm:text-[2.6rem] ${allDone ? 'text-white/40' : ''}`}>{lo === hi ? lo : `${lo}–${hi}`}</div>
                      <div className="font-head text-xs font-extrabold uppercase tracking-widest text-soft">{lo === hi ? 'Match' : 'Matches'}</div>
                    </>
                  )
                })() : (
                  <>
                    <div className={`font-display text-4xl leading-none tabular-nums sm:text-[2.6rem] ${allDone ? 'text-white/40' : ''}`}>{fmt12(time).split(' ')[0]}</div>
                    <div className="font-head text-xs font-extrabold uppercase tracking-widest text-soft">{fmt12(time).split(' ')[1]}</div>
                  </>
                )}
              </motion.div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {list.map(({ sport, m }) => <MatchCard key={m.id} sport={sport} m={m} />)}
              </div>
            </div>
          )
        })}
        {!groups.length && <p className="text-soft">No matches.</p>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Find my matches
// ---------------------------------------------------------------------------

export function playerMatches(state: AppState, name: string) {
  const out: (FlatMatch & { possible: boolean; teamName: string })[] = []
  for (const sport of state.sports) {
    const mm = matchById(sport)
    for (const team of sport.teams.filter((t) => t.players.includes(name))) {
      for (const m of teamPath(sport, team.id)) {
        const direct = [m.sideA, m.sideB].some((s) => possibleTeams(sport, s, mm).length === 1 && possibleTeams(sport, s, mm)[0] === team.id)
        out.push({ sport, m, possible: !direct, teamName: team.name })
      }
    }
  }
  return out.sort((a, b) => toMin(a.m.start) - toMin(b.m.start))
}

export function FindMyMatches() {
  const { state } = useLive()
  const [q, setQ] = useState(() => localStorage.getItem('cg-me') ?? '')
  const nav = useNavigate()
  const names = Object.keys(state.players).sort()
  const hits = q.trim().length >= 2 ? names.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : []
  const exact = names.find((n) => n.toLowerCase() === q.trim().toLowerCase())
  return (
    <div className="glass-strong relative overflow-hidden rounded-3xl p-5 sm:p-8">
      <div className="beam opacity-50" />
      <div className="relative grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <p className="font-head text-xs font-extrabold uppercase tracking-[0.3em] text-brand">Personal schedule</p>
          <h3 className="font-display text-4xl uppercase leading-none sm:text-5xl">Find my matches</h3>
          <p className="mt-3 text-soft">Type your name to see every match you are in, across all sports, with how long until the next one.</p>
          <label className="mt-5 flex items-center gap-3 rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/15 focus-within:ring-brand">
            <Search className="h-5 w-5 text-brand" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Asif Mannan" className="w-full bg-transparent text-lg outline-none placeholder:text-soft/60" aria-label="Your name" />
            {q && <button onClick={() => setQ('')} aria-label="Clear"><X className="h-4 w-4 text-soft" /></button>}
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {hits.filter((h) => h !== exact).map((h) => (
              <button key={h} onClick={() => setQ(h)} className="inline-flex items-center gap-2 rounded-full bg-white/8 py-1 pl-1 pr-3 text-sm ring-1 ring-white/10 hover:bg-white/15">
                <Avatar name={h} photo={state.players[h]?.photo} size={24} ring={false} /> {h}
              </button>
            ))}
          </div>
        </div>
        <div>
          {exact ? <PlayerSchedule name={exact} onOpen={() => { localStorage.setItem('cg-me', exact); nav(`/player/${encodeURIComponent(exact)}`) }} /> : (
            <div className="grid h-full place-items-center rounded-2xl border border-dashed border-white/15 p-8 text-center text-soft">
              <div>
                <Users className="mx-auto mb-2 h-8 w-8 text-brand" />
                {q.trim().length >= 2 && !hits.length ? 'No player with that name.' : 'Your matches will appear here.'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function PlayerSchedule({ name, onOpen }: { name: string; onOpen?: () => void }) {
  const { state, clock } = useLive()
  const list = playerMatches(state, name)
  const upcoming = list.find(({ m }) => matchStatus(m, clock) !== 'done')
  const sports = [...new Set(list.map((x) => x.sport.name))]
  const hint = (() => {
    if (!upcoming) return list.length ? 'All your matches are done. Well played!' : 'No matches yet.'
    if (matchStatus(upcoming.m, clock) === 'live') return `You are on now: ${courtLabel(upcoming.m)}`
    if (upcoming.m.seq) return `Your next match: ${upcoming.sport.name} Match ${upcoming.m.no} · matches are played in order, watch the TV for your turn`
    const t = eventInstant(state.event.date, upcoming.m.start, state.event.timezone) - clock.now
    return `Next match in ${humanDuration(t)} · ${upcoming.sport.name} · ${upcoming.m.court}`
  })()
  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar name={name} photo={state.players[name]?.photo} size={64} color="#F58C45" />
        <div className="min-w-0">
          <div className="truncate font-head text-2xl font-extrabold">{name}</div>
          {state.players[name]?.title && <div className="text-xs font-bold uppercase tracking-widest text-brand-soft">{state.players[name]!.title}</div>}
          <div className="text-sm text-soft">{sports.join(' · ') || 'No sports'}</div>
        </div>
      </div>
      <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand/15 px-3 py-2 font-head text-sm font-bold text-brand-soft ring-1 ring-brand/40">
        <Clock3 className="h-4 w-4" /> {hint}
      </div>
      <ul className="mt-4 space-y-2">
        {list.map(({ sport, m, possible, teamName }) => (
          <li key={m.id + teamName} className={`flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10 ${matchStatus(m, clock) === 'done' ? 'opacity-50' : ''}`}>
            <span className="w-20 font-display text-xl tabular-nums">{whenLabel(m)}</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg" style={{ background: `${sportColor(sport.id)}33`, color: lighten(sportColor(sport.id)) }}><SportIcon id={sport.id} className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-head text-sm font-bold">{sport.name} · {roundLabel(m)}</span>
              <span className="block truncate text-xs text-soft">{courtLabel(m)} · {teamName}{possible ? ' · if you win' : ''}</span>
            </span>
            <StatusBadge status={matchStatus(m, clock)} compact />
          </li>
        ))}
      </ul>
      {onOpen && list.length > 0 && (
        <button onClick={onOpen} className="mt-4 inline-flex items-center gap-2 font-head text-sm font-bold text-brand hover:underline">
          Open my page <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

export function firstMatchOf(sport: Sport, teamId: string) {
  return teamPath(sport, teamId).find((m) => [m.sideA, m.sideB].some((s) => s?.type === 'team' && s.ref === teamId))
}

export function TeamCard({ sport, teamId, index }: { sport: Sport; teamId: string; index: number }) {
  const { state } = useLive()
  const team = sport.teams.find((t) => t.id === teamId)!
  const first = firstMatchOf(sport, teamId)
  const color = sportColor(sport.id)
  const num = team.id.split('-').pop()!
  const trio = sport.teamType === 'doubles' && team.players.length === 3
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{ delay: (index % 6) * 0.04, type: 'spring', stiffness: 220, damping: 24 }}
      whileHover={{ y: -6, rotateX: 4, rotateY: -4 }}
      style={{ transformPerspective: 800 }}
    >
      <Link to={`/team/${sport.id}/${team.id}`} className="glass glass-hover group relative flex gap-4 overflow-hidden rounded-2xl p-4">
        <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl transition group-hover:opacity-50" style={{ background: color }} />
        <div className="grid h-[84px] w-[76px] shrink-0 place-items-center rounded-xl bg-brand text-ground shadow-[0_10px_24px_-10px_rgba(245,140,69,.8)]">
          <div className="text-center leading-none">
            <div className="font-head text-[10px] font-extrabold tracking-[0.2em]">TEAM</div>
            <div className="font-display text-[2.6rem]">{sport.teamType === 'squad' ? num : num.padStart(2, '0')}</div>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          {sport.teamType === 'squad' && <div className="truncate font-display text-xl uppercase">{team.name}</div>}
          <div className={sport.teamType === 'squad' ? 'mt-1 flex flex-wrap gap-1.5' : 'space-y-1.5'}>
            {team.players.map((p) =>
              sport.teamType === 'squad' ? (
                <Avatar key={p} name={p} photo={state.players[p]?.photo} size={30} color={color} />
              ) : (
                <div key={p} className="flex items-center gap-2">
                  <Avatar name={p} photo={state.players[p]?.photo} size={30} color={color} />
                  <span className="min-w-0">
                    <span className="block truncate font-head text-[15px] font-extrabold leading-tight">{p}</span>
                    {state.players[p]?.title && <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-brand-soft">{state.players[p]!.title}</span>}
                  </span>
                </div>
              ),
            )}
          </div>
          {sport.teamType === 'squad' && <div className="mt-1.5 line-clamp-2 text-xs text-soft">{team.players.join(' · ')}</div>}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-soft">
            {first && <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /> First match {whenLabel(first)}{first.seq ? '' : ` · ${first.court}`}</span>}
            {hasBye(sport, team.id) && <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold">Bye to {first?.round}</span>}
            {trio && <span className="rounded-full bg-brand/20 px-2 py-0.5 font-bold text-brand-soft">Rotating trio</span>}
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

/** Shown for "open for all" sports instead of teams, bracket and times. */
export function OpenCard({ sport, compact = false }: { sport: Sport; compact?: boolean }) {
  const color = sportColor(sport.id)
  return (
    <div className={`glass relative overflow-hidden rounded-3xl text-center ${compact ? 'p-6' : 'p-8 sm:p-10'}`}>
      <div className="absolute inset-0 opacity-70" style={{ background: `radial-gradient(circle at 50% 0%, ${color}45, transparent 60%)` }} />
      <div className="relative">
        <motion.div animate={{ y: [0, -8, 0], rotate: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut' }} className="mx-auto inline-block" style={{ color }}>
          <SportIcon id={sport.id} className={compact ? 'h-12 w-12 drop-shadow-[0_0_24px_currentColor]' : 'h-16 w-16 drop-shadow-[0_0_24px_currentColor]'} />
        </motion.div>
        <div className={`mt-3 font-display uppercase ${compact ? 'text-3xl' : 'text-4xl sm:text-5xl'}`}>Open <span className="text-brand">for all</span></div>
        <p className="mx-auto mt-3 max-w-md text-soft">No sign-up and no fixed teams. Anyone can come to {sport.venue} and play {sport.name} any time during the event. Just turn up!</p>
      </div>
    </div>
  )
}

/** Shown instead of the team list while a sport's teams are not decided yet. */
export function TbaCard({ sport }: { sport: Sport }) {
  const color = sportColor(sport.id)
  return (
    <div className="glass relative overflow-hidden rounded-3xl p-8 text-center sm:p-10">
      <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 50% 0%, ${color}40, transparent 60%)` }} />
      <div className="relative">
        <motion.div animate={{ y: [0, -8, 0], rotate: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 3.5, ease: 'easeInOut' }} className="mx-auto inline-block" style={{ color }}>
          <SportIcon id={sport.id} className="h-16 w-16 drop-shadow-[0_0_24px_currentColor]" />
        </motion.div>
        <div className="mt-4 font-display text-4xl uppercase sm:text-5xl">To be <span className="text-brand">announced</span></div>
        <p className="mx-auto mt-3 max-w-md text-soft">{sport.name} teams are being finalised. Line-ups will appear here as soon as they are confirmed. The match times below stay the same.</p>
      </div>
    </div>
  )
}

export function TeamsGrid({ filter }: { filter: string }) {
  const { state } = useLive()
  const sports = state.sports.filter((s) => filter === 'ALL' || s.id === filter)
  return (
    <div className="space-y-10">
      {sports.map((s) => (
        <div key={s.id}>
          <div className="mb-4 flex items-center gap-3">
            <SportChip id={s.id} name={s.name} />
            <span className="text-sm text-soft">{s.open ? 'Open for all' : s.tba ? 'Teams to be announced' : `${s.teams.length} ${s.teamType === 'doubles' ? 'doubles teams' : 'squads'} · first name is captain`}</span>
          </div>
          {s.open ? <OpenCard sport={s} compact /> : s.tba ? <TbaCard sport={s} /> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {s.teams.map((t, i) => <TeamCard key={t.id} sport={s} teamId={t.id} index={i} />)}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Brackets (lazy: render when scrolled near)
// ---------------------------------------------------------------------------

export function LazyMount({ children, minHeight = 300 }: { children: React.ReactNode; minHeight?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!ref.current || on) return
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setOn(true) }, { rootMargin: '400px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [on])
  return <div ref={ref} style={{ minHeight: on ? undefined : minHeight }}>{on ? children : null}</div>
}

export function Brackets({ filter }: { filter: string }) {
  const { state } = useLive()
  const sports = state.sports.filter((s) => filter === 'ALL' || s.id === filter)
  return (
    <div className="space-y-8">
      {sports.map((s) => (
        <div key={s.id} className="glass rounded-3xl p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <SportChip id={s.id} name={s.name} />
            <span className="text-sm text-soft">{s.open ? 'Open for all · no knockout' : s.format}</span>
            <Link to={`/sport/${s.id}`} className="ml-auto inline-flex items-center gap-1 font-head text-sm font-bold text-brand hover:underline">Open <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {s.open ? <OpenCard sport={s} compact /> : (
            <>
              {s.matches.some((m) => m.group) && (
                <div className="mb-6">
                  <div className="mb-2 font-head text-xs font-extrabold uppercase tracking-[0.25em] text-brand">Group stage · top two go through</div>
                  <LazyMount minHeight={300}><GroupTables sport={s} compact /></LazyMount>
                  <div className="mb-2 mt-6 font-head text-xs font-extrabold uppercase tracking-[0.25em] text-brand">Knockout stage</div>
                </div>
              )}
              <LazyMount minHeight={360}><Bracket sport={s} /></LazyMount>
            </>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Champions
// ---------------------------------------------------------------------------

export function Champions() {
  const { state } = useLive()
  const reduce = useReducedMotion()
  const winners = state.sports.map((s) => ({ s, t: champion(s) })).filter((x) => x.t)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!winners.length || reduce || !ref.current) return
    const key = 'cg-confetti:' + winners.map((w) => `${w.s.id}=${w.t!.id}`).join(',')
    if (localStorage.getItem(key)) return
    const io = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return
      localStorage.setItem(key, '1')
      confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 }, colors: ['#F58C45', '#ffffff', '#27407F', '#ffb27d'] })
      io.disconnect()
    }, { threshold: 0.4 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [winners.length, reduce])
  return (
    <div ref={ref} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {state.sports.map((s) => {
        const t = champion(s)
        const f = finalOf(s)
        const color = sportColor(s.id)
        return (
          <motion.div key={s.id} initial={{ opacity: 0, scale: 0.94 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} className={`relative overflow-hidden rounded-3xl p-6 ${t ? 'glass-strong ring-2 ring-brand/70' : 'glass'}`}>
            <span className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full opacity-30 blur-3xl" style={{ background: t ? '#F58C45' : color }} />
            <div className="relative flex items-center justify-between">
              <SportChip id={s.id} name={s.name} />
              <Trophy className={`h-9 w-9 ${t ? 'text-brand drop-shadow-[0_0_14px_rgba(245,140,69,.8)]' : 'text-white/25'}`} />
            </div>
            {t ? (
              <div className="relative mt-5">
                <div className="font-head text-xs font-extrabold uppercase tracking-[0.3em] text-brand">Champions</div>
                <div className="mt-1 font-display text-3xl uppercase">{s.teamType === 'squad' ? t.name : t.name}</div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <AvatarStack names={t.players} players={state.players} size={34} color="#F58C45" />
                </div>
                <div className="mt-2 text-sm text-soft">{t.players.join(' · ')}</div>
                {f?.score && <div className="mt-2 text-xs text-soft">Final score {f.score}</div>}
              </div>
            ) : (
              <div className="relative mt-5 text-soft">
                <div className="font-display text-3xl uppercase text-white/70">To be decided</div>
                {f && <div className="mt-1 text-sm">{f.seq ? `Final is Match ${f.no}` : `Final at ${fmt12(f.start)} · ${f.court}`}</div>}
              </div>
            )}
          </motion.div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sport line-up poster (the Badminton poster style, for every sport)
// ---------------------------------------------------------------------------

export function SportPoster({ sport }: { sport: Sport }) {
  const players = new Set(sport.teams.flatMap((t) => t.players)).size
  const sorted = [...sport.matches].sort((a, b) => toMin(a.start) - toMin(b.start))
  const f = finalOf(sport)
  const color = sportColor(sport.id)
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0" style={{ background: `linear-gradient(160deg, ${color}33, transparent 45%)` }} />
      <div className="absolute -left-1/4 top-0 h-[60%] w-[150%] -skew-y-6 bg-white/[0.04]" />
      <Stars count={40} seed={sport.id.charCodeAt(0)} />
      <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <LogoTile size={64} />
            <div>
              <div className="font-head text-sm font-extrabold uppercase tracking-[0.3em]">Care Guide Sports Day 2026</div>
              <div className="text-soft">{longDate('2026-12-12')}</div>
            </div>
          </div>
          <motion.div initial={{ rotate: -30, scale: 0.6, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 10 }} className="hidden sm:block" style={{ color }}>
            <motion.div animate={{ y: [0, -8, 0], rotate: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}>
              <SportIcon id={sport.id} className="h-28 w-28 drop-shadow-[0_0_30px_currentColor]" />
            </motion.div>
          </motion.div>
        </div>
        <p className="mt-8 font-head text-sm font-extrabold uppercase tracking-[0.4em] text-brand">Official</p>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="font-display text-[16vw] uppercase leading-[0.85] sm:text-[8.5rem]">{sport.name}</motion.h1>
        <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="font-display text-[11vw] uppercase leading-[0.9] text-brand sm:text-7xl">{sport.open ? 'Open for all' : sport.tba ? 'To be announced' : 'Line-up'}</motion.div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[[sport.open ? 'All' : sport.tba ? 'TBA' : players, sport.open ? 'welcome' : 'players'], [sport.open ? '—' : sport.tba ? 'TBA' : sport.teams.length, sport.teamType === 'doubles' ? 'doubles teams' : 'squads'], [sport.open ? 'Free' : sport.matches.length, sport.open ? 'to join' : sport.matches.some((m) => m.group) ? 'matches' : 'knockout matches'], [sport.courts.length, sport.courts.length === 1 ? 'venue' : sport.id === 'BD' ? 'courts' : 'tables']].map(([n, l], i) => (
            <motion.div key={String(l)} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.06 }} className="glass rounded-2xl p-4">
              <div className="font-display text-5xl">{n}</div>
              <div className="text-soft">{l}</div>
            </motion.div>
          ))}
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {(sport.open ? [['When', 'Any time during the event'], ['Format', 'Open play, no knockout'], ['Venue', sport.venue]] : (sport.sequential ? [['Play', 'In order: Match 1, 2, 3 …'], ['The final', f ? `Match ${f.no}` : '—'], ['Venue', sport.venue]] : [['First serve', sorted[0] ? fmt12(sorted[0].start) : '—'], ['The final', f ? `${fmt12(f.start)} · ${f.court}` : '—'], sport.referee ? ['Referee', sport.referee] : ['Venue', sport.venue]])).map(([k, v]) => (
            <div key={k} className="border-t-2 border-brand pt-3">
              <div className="text-sm text-soft">{k}</div>
              <div className="font-head text-2xl font-extrabold">{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap justify-between gap-2 font-head font-bold">
          <span>{sport.open ? 'Open play · come and go as you like' : sport.matches.some((m) => m.group) ? `${sport.format} · group stage, top two go through, then knockout` : sport.matches.some((m) => m.round === '3rd place') ? `${sport.format} · semi-finals, then a final and a 3rd-place match: every team plays twice` : `${sport.format} · lose once and you're out`}</span>
          <span className="text-brand">{sport.open ? 'Everyone is welcome' : 'Report 5 min before your match'}</span>
        </div>
      </div>
      <Stripes large moving />
    </section>
  )
}

// ---------------------------------------------------------------------------
// Formats & rules
// ---------------------------------------------------------------------------

export function Rules() {
  const { state } = useLive()
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {state.sports.map((s, i) => (
        <motion.div key={s.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className="glass glass-hover rounded-2xl p-5">
          <div className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: `${sportColor(s.id)}30`, color: lighten(sportColor(s.id)) }}>
            <SportIcon id={s.id} className="h-6 w-6" />
          </div>
          <div className="mt-3 font-display text-2xl uppercase">{s.name}</div>
          {s.open ? (
            <>
              <div className="mt-1 text-sm font-bold text-brand">Open for all</div>
              <ul className="mt-3 space-y-1 text-sm text-soft">
                <li>No sign-up, no fixed teams</li>
                <li>{s.venue} · any time during the event</li>
              </ul>
            </>
          ) : (
            <>
              <div className="mt-1 text-sm text-white/90">{s.format}</div>
              <ul className="mt-3 space-y-1 text-sm text-soft">
                <li>{s.matchMinutes} min per match slot</li>
                <li>{s.venue} · {s.courts.join(', ')}</li>
                {s.referee && <li>Referee: {s.referee}</li>}
                <li>{s.tba ? 'Teams to be announced' : `${s.teams.length} ${s.teamType === 'doubles' ? 'doubles teams' : 'squads'}`} · {s.matches.some((m) => m.group) ? 'groups + knockout' : s.matches.some((m) => m.round === '3rd place') ? 'semi-finals, final + 3rd place' : 'knockout'}</li>
              </ul>
            </>
          )}
        </motion.div>
      ))}
      <div className="glass rounded-2xl p-5 sm:col-span-2 lg:col-span-5">
        <div className="grid gap-4 text-sm text-soft sm:grid-cols-3">
          <p><span className="font-head font-bold text-white">Groups, then knockout.</span> Badminton starts with groups: everyone plays everyone in their group and the top two go through. From the Round of 16 on it is knockout: lose once and you are out. Futsal and Indoor Cricket: two semi-finals, then the winners play the final and the losers play for 3rd place, so every team plays twice.</p>
          <p><span className="font-head font-bold text-white">Be on time.</span> Stay close to your court and check the order of play: when your match is next, be ready to step on.</p>
          <p><span className="font-head font-bold text-white">In order, no clock times.</span> Matches are played one after another (Match 1, 2, 3 …) as courts free up. If you are on court in one sport, your match in another waits for you.</p>
        </div>
      </div>
    </div>
  )
}
