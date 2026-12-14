import { motion, useReducedMotion } from 'framer-motion'
import { LogIn, Sparkles, Trophy } from 'lucide-react'
import type { AppState } from '../lib/types'
import { sportColor } from '../lib/types'
import { champion } from '../lib/bracket'
import { LogoTile, SportIcon, Stars, Stripes } from './brand'

/**
 * Shown on every link (view, TV and admin) while the event is over and the site is switched off.
 * Admins switch it on and off from the admin panel; on the admin link a small sign-in button stays.
 */
export function ClosedPage({ state, tv = false, onSignIn }: { state: AppState; tv?: boolean; onSignIn?: () => void }) {
  const reduce = useReducedMotion()
  const ev = state.event
  const year = ev.date?.slice(0, 4) ?? ''
  const name = ev.name?.replace(new RegExp(`\\s*${year}$`), '') || 'Sports Day'
  const players = Object.keys(state.players).length
  const sports = state.sports.length
  const teams = state.sports.filter((s) => !s.open).reduce((n, s) => n + s.teams.length, 0)
  const champs = state.sports.map((s) => ({ s, t: s.open ? null : champion(s) })).filter((x) => x.t)
  const day = ev.date ? new Date(ev.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''
  const rise = (d: number) => ({ initial: reduce ? false : { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, type: 'spring' as const, stiffness: 140, damping: 20 } })

  return (
    <div className={`relative flex min-h-dvh flex-col overflow-hidden ${tv ? 'h-dvh' : ''}`}>
      <Stars count={tv ? 120 : 80} />
      <div className="beam" />
      {/* soft colour glows */}
      <span className="pointer-events-none absolute -left-40 top-1/4 h-[28rem] w-[28rem] rounded-full bg-brand/25 blur-[120px]" />
      <span className="pointer-events-none absolute -right-40 bottom-10 h-[30rem] w-[30rem] rounded-full bg-[#3b5bdb]/25 blur-[130px]" />

      <main className={`relative mx-auto flex w-full flex-1 flex-col items-center justify-center px-5 text-center ${tv ? 'max-w-[92vw] py-[3vh]' : 'max-w-5xl py-14'}`}>
        <motion.div initial={reduce ? false : { scale: 0.3, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }}>
          <LogoTile size={tv ? Math.round((typeof window === 'undefined' ? 800 : window.innerHeight) * 0.12) : 104} />
        </motion.div>

        <motion.div {...rise(0.25)} className={`font-head font-extrabold uppercase tracking-[0.35em] text-brand ${tv ? 'mt-[2.5vh] text-[2.1vh]' : 'mt-7 text-xs sm:text-sm'}`}>
          {name} {year} · {day}
        </motion.div>

        <motion.h1 {...rise(0.4)} className={`font-display uppercase leading-[0.85] ${tv ? 'mt-[1vh] text-[15vh]' : 'mt-3 text-[17vw] sm:text-[8.5rem]'}`}>
          <span className="block">That&rsquo;s</span>
          <span className="block bg-gradient-to-r from-brand via-[#ffc59a] to-brand bg-clip-text text-transparent">a wrap</span>
        </motion.h1>

        <motion.p {...rise(0.55)} className={`mx-auto text-white/85 ${tv ? 'mt-[2.5vh] max-w-[120vh] text-[2.6vh]' : 'mt-6 max-w-2xl text-base sm:text-lg'}`}>
          Thank you to every player, organiser and supporter who made the day. The games are over, and the live site is resting until the next match day.
        </motion.p>

        <motion.div {...rise(0.7)} className={`glass-strong inline-flex items-center gap-3 rounded-full px-5 py-2.5 font-head font-bold ${tv ? 'mt-[2.5vh] text-[2.2vh]' : 'mt-7 text-sm'}`}>
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand" />
          </span>
          Temporarily offline · back for the next event
        </motion.div>

        {/* the day in numbers */}
        <motion.div {...rise(0.85)} className={`grid w-full grid-cols-3 gap-3 ${tv ? 'mt-[3.5vh] max-w-[90vh]' : 'mt-10 max-w-2xl'}`}>
          {[[players, 'players'], [sports, 'sports'], [teams, 'teams']].map(([n, l]) => (
            <div key={l} className={`glass rounded-2xl px-3 ${tv ? 'py-[1.6vh]' : 'py-4'}`}>
              <div className={`font-display leading-none ${tv ? 'text-[7vh]' : 'text-5xl'}`}>{n}</div>
              <div className={`mt-1 text-soft ${tv ? 'text-[2vh]' : 'text-sm'}`}>{l}</div>
            </div>
          ))}
        </motion.div>

        {/* sports played */}
        <motion.div {...rise(1)} className={`flex flex-wrap justify-center gap-2 ${tv ? 'mt-[2.5vh]' : 'mt-6'}`}>
          {state.sports.map((s) => (
            <span key={s.id} className={`inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1.5 font-head font-bold ring-1 ring-white/10 ${tv ? 'text-[1.8vh]' : 'text-xs'}`}>
              <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: sportColor(s.id) }}><SportIcon id={s.id} className="h-3.5 w-3.5" /></span>
              {s.name}
            </span>
          ))}
        </motion.div>

        {champs.length > 0 && (
          <motion.div {...rise(1.1)} className={`w-full ${tv ? 'mt-[3vh]' : 'mt-10'}`}>
            <div className={`mb-3 inline-flex items-center gap-2 font-head font-extrabold uppercase tracking-[0.3em] text-brand ${tv ? 'text-[1.8vh]' : 'text-xs'}`}><Trophy className="h-4 w-4" /> Champions</div>
            <div className="flex flex-wrap justify-center gap-3">
              {champs.map(({ s, t }) => (
                <div key={s.id} className="glass rounded-2xl px-4 py-3 text-left">
                  <div className="text-xs font-bold uppercase tracking-widest text-soft">{s.name}</div>
                  <div className="font-head text-lg font-extrabold">{s.teamType === 'doubles' ? t!.players.join(' & ') : t!.name}</div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        <motion.div {...rise(1.2)} className={`inline-flex items-center gap-2 text-soft ${tv ? 'mt-[3vh] text-[2vh]' : 'mt-10 text-sm'}`}>
          <Sparkles className="h-4 w-4 text-brand" /> See you at the next one
        </motion.div>

        {onSignIn && (
          <button onClick={onSignIn} className="mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-soft ring-1 ring-white/15 transition hover:bg-white/10 hover:text-white">
            <LogIn className="h-3.5 w-3.5" /> Organiser sign in
          </button>
        )}
      </main>
      <Stripes large moving />
    </div>
  )
}
