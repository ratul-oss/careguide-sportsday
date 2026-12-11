import { AnimatePresence, motion } from 'framer-motion'
import confetti from 'canvas-confetti'
import { ArrowRight, Crown, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLive } from '../lib/live'
import { sportColor } from '../lib/types'
import type { AppState } from '../lib/types'
import { childrenOf, finalOf, groupStandings, matchById, roundLabel, sideLabel, whenLabel } from '../lib/bracket'
import { fmt12 } from '../lib/time'
import { Avatar, SportChip, SportIcon } from './brand'

/** Players' names when the team only has a code like "BD-09"; otherwise the team name. */
export function teamTitle(l: { team: { id: string; name: string; players: string[] } | null; label: string }) {
  if (!l.team) return l.label
  const coded = l.team.name === l.team.id || /^[A-Z]{2}-\d+$/.test(l.team.name)
  return coded && l.team.players.length ? l.team.players.join(' & ') : l.team.name
}

export type Shout = { sportId: string; matchId: string; key: string }

const SHOUT_MS = 11000
const CHAMP_MS = 16000

/** "BD R1-2=A" for every decided match. Used to spot new results. */
function resultKeys(state: AppState) {
  const out = new Map<string, Shout>()
  for (const s of state.sports) for (const m of s.matches) if (m.winner) out.set(m.id, { sportId: s.id, matchId: m.id, key: `${m.id}=${m.winner}` })
  return out
}

/**
 * Watches live results. Whenever a winner is saved (or changed) after the page opened,
 * queues a shoutout. Results that were already there when the TV opened are not shouted.
 */
export function useShoutouts() {
  const { state, meta } = useLive()
  const seen = useRef<Set<string> | null>(null)
  const settleUntil = useRef(0)
  const [queue, setQueue] = useState<Shout[]>([])
  useEffect(() => {
    if (!meta.loaded) return
    const now = resultKeys(state)
    const keys = new Set([...now.values()].map((s) => s.key))
    // First snapshots (offline cache, then server) only set the baseline: old results are not shouted.
    if (!seen.current) settleUntil.current = Date.now() + 6000
    if (!seen.current || Date.now() < settleUntil.current) { seen.current = keys; return }
    const fresh = [...now.values()].filter((s) => !seen.current!.has(s.key))
    seen.current = keys
    // drop queued shouts whose result was cleared or changed
    setQueue((q) => [...q.filter((s) => now.get(s.matchId)?.key === s.key.replace(/:\d+$/, '')), ...fresh])
  }, [state, meta.loaded])
  const latest = () => {
    // the most recently played decided match (by start time) — for the "replay" key
    let best: Shout | null = null
    let bestStart = ''
    for (const s of resultKeys(state).values()) {
      const m = state.sports.find((x) => x.id === s.sportId)!.matches.find((x) => x.id === s.matchId)!
      if (m.start >= bestStart) { best = s; bestStart = m.start }
    }
    return best
  }
  return {
    current: queue[0] ?? null,
    pending: Math.max(0, queue.length - 1),
    done: () => setQueue((q) => q.slice(1)),
    replay: () => { const l = latest(); if (l) setQueue((q) => [...q, { ...l, key: l.key + ':' + Date.now() }]) },
  }
}

/** Short synthesized fanfare. Silently does nothing if the browser blocks audio. */
function fanfare(big: boolean) {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const notes = big ? [523, 659, 784, 1047, 784, 1047] : [523, 659, 784, 1047]
    const step = 0.13
    notes.forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'triangle'
      o.frequency.value = f
      const t = ctx.currentTime + i * step
      const len = i === notes.length - 1 ? 0.7 : step * 0.95
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + len)
      o.connect(g).connect(ctx.destination)
      o.start(t)
      o.stop(t + len + 0.05)
    })
    setTimeout(() => ctx.close(), 2500)
  } catch { /* no audio */ }
}

function burst(color: string, big: boolean) {
  const colors = [color, '#F58C45', '#ffffff', '#ffd27d']
  const fire = (x: number, angle: number) => confetti({ particleCount: big ? 120 : 70, angle, spread: 70, startVelocity: 60, origin: { x, y: 0.75 }, colors, zIndex: 100 })
  fire(0, 60); fire(1, 120)
  const t1 = setTimeout(() => { fire(0.1, 70); fire(0.9, 110) }, 700)
  const t2 = big ? setTimeout(() => confetti({ particleCount: 200, spread: 140, origin: { y: 0.35 }, colors, zIndex: 100, scalar: 1.2 }), 1400) : undefined
  return () => { clearTimeout(t1); if (t2) clearTimeout(t2) }
}

export function ShoutoutOverlay({ shout, pending, sound, onDone }: { shout: Shout | null; pending: number; sound: boolean; onDone: () => void }) {
  const { state } = useLive()
  const sport = shout ? state.sports.find((s) => s.id === shout.sportId) : undefined
  const m = sport?.matches.find((x) => x.id === shout!.matchId)
  const valid = !!(sport && m?.winner)
  const isFinal = valid && finalOf(sport!)?.id === m!.id
  const ms = isFinal ? CHAMP_MS : SHOUT_MS
  const color = sport ? sportColor(sport.id) : '#F58C45'

  useEffect(() => {
    if (!shout) return
    if (!valid) { onDone(); return }
    if (sound) fanfare(isFinal)
    const stop = burst(color, isFinal)
    const t = setTimeout(onDone, ms)
    return () => { clearTimeout(t); stop() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shout?.key])

  let body = null
  if (valid) {
    const mm = matchById(sport!)
    const win = sideLabel(sport!, m!.winner === 'A' ? m!.sideA : m!.sideB, mm)
    const lose = sideLabel(sport!, m!.winner === 'A' ? m!.sideB : m!.sideA, mm)
    const players = win.team?.players ?? []
    const next = m!.group ? undefined : childrenOf(sport!, m!.id).find((c) => [c.sideA, c.sideB].some((s) => s?.type === 'winnerOf' && s.ref === m!.id))
    const gst = m!.group ? groupStandings(sport!, m!.group) : null
    const gpos = gst && win.teamId ? gst.rows.findIndex((r) => r.teamId === win.teamId) + 1 : 0
    const gwins = gst && win.teamId ? gst.rows.find((r) => r.teamId === win.teamId)?.w ?? 0 : 0
    const nextOpp = next ? sideLabel(sport!, next.sideA?.type === 'winnerOf' && next.sideA.ref === m!.id ? next.sideB : next.sideA, mm) : null
    const n = Math.max(players.length, 1)
    const vh = typeof window === 'undefined' ? 800 : window.innerHeight
    const vw = typeof window === 'undefined' ? 1400 : window.innerWidth
    // one row, sized to fit both the screen height and width
    const photo = Math.round(Math.min(n <= 2 ? vh * 0.26 : n <= 4 ? vh * 0.2 : vh * 0.15, (vw * 0.8) / n - 40))
    body = (
      <>
        {/* rotating sunburst */}
        <motion.div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[220vmax] w-[220vmax] -translate-x-1/2 -translate-y-1/2 opacity-30"
          style={{ background: `repeating-conic-gradient(from 0deg, ${color} 0deg 6deg, transparent 6deg 18deg)`, maskImage: 'radial-gradient(circle, black 0%, transparent 55%)', WebkitMaskImage: 'radial-gradient(circle, black 0%, transparent 55%)' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 60, ease: 'linear', repeat: Infinity }}
        />
        <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse at center, ${color}55 0%, transparent 60%)` }} />

        <div className="relative z-10 flex h-full flex-col items-center justify-center px-[4vw] text-center">
          <motion.div initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.1 }} className="flex items-center gap-3">
            <SportChip id={sport!.id} name={sport!.name} />
            <span className="font-head text-[1.3vw] font-bold uppercase tracking-[0.25em] text-soft">{roundLabel(m!)}{m!.seq ? ` · Match ${m!.no}` : ` · ${m!.court}`}</span>
          </motion.div>

          <motion.div
            initial={{ scale: 0.3, opacity: 0, rotate: -8 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 12, delay: 0.2 }}
            className="mt-[2vh] flex items-center gap-[1.5vw]"
          >
            {isFinal ? <Crown className="h-[6vw] w-[6vw] text-brand drop-shadow-[0_0_30px_rgba(245,140,69,0.8)]" /> : <Trophy className="h-[5vw] w-[5vw] text-brand drop-shadow-[0_0_30px_rgba(245,140,69,0.8)]" />}
            <span
              className="font-display text-[9vw] uppercase leading-[0.9] tracking-wide"
              style={{ background: 'linear-gradient(180deg,#fff 20%,#ffd2ae 60%,#F58C45 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 6px 30px rgba(245,140,69,0.45))' }}
            >
              {isFinal ? 'Champions!' : 'Winner!'}
            </span>
            {isFinal ? <Crown className="h-[6vw] w-[6vw] text-brand drop-shadow-[0_0_30px_rgba(245,140,69,0.8)]" /> : <Trophy className="h-[5vw] w-[5vw] text-brand drop-shadow-[0_0_30px_rgba(245,140,69,0.8)]" />}
          </motion.div>

          {players.length > 0 && (
            <div className="mt-[3vh] flex items-start justify-center gap-[2vw]">
              {players.map((p, k) => (
                <motion.div key={p} initial={{ y: 80, opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 14, delay: 0.5 + k * 0.15 }} className="flex flex-col items-center">
                  <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: k * 0.3 }} className="rounded-full p-1.5" style={{ background: `conic-gradient(from 0deg, ${color}, #F58C45, #fff, ${color})`, boxShadow: `0 0 60px ${color}88` }}>
                    <Avatar name={p} photo={state.players[p]?.photo} size={photo} color={color} ring={false} />
                  </motion.div>
                  <div className={`mt-3 font-head font-extrabold leading-tight ${n > 4 ? 'max-w-[13vw] text-[1.15vw]' : 'max-w-[22vw] text-[1.6vw]'}`}>{p}</div>
                  {state.players[p]?.title && <div className={`mt-1 font-head font-bold uppercase tracking-widest text-brand ${n > 4 ? 'text-[0.8vw]' : 'text-[1vw]'}`}>{state.players[p]!.title}</div>}
                </motion.div>
              ))}
            </div>
          )}

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-[2.5vh] max-w-[90vw] font-display text-[4.2vw] uppercase leading-none">
            {teamTitle(win)}
          </motion.div>
          {win.team && teamTitle(win) !== win.team.name && <div className="mt-1 font-head text-[1.1vw] font-bold uppercase tracking-[0.3em] text-soft">Team {win.team.name}</div>}

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-[1.5vh] flex items-center gap-4 text-[1.6vw] text-soft">
            <span>beat <span className="font-bold text-white">{teamTitle(lose)}</span></span>
            {m!.score && <span className="glass rounded-2xl px-5 py-1 font-display text-[2.4vw] text-white">{m!.score}</span>}
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6 }} className="mt-[3vh]">
            {isFinal ? (
              <div className="glass-strong flex items-center gap-3 rounded-full px-8 py-3 font-head text-[1.5vw] font-extrabold uppercase tracking-widest text-brand">
                <SportIcon id={sport!.id} className="h-[1.8vw] w-[1.8vw]" /> {sport!.name} champions 2026
              </div>
            ) : gst ? (
              <div className="glass-strong flex items-center gap-4 rounded-full px-8 py-3 text-[1.4vw]">
                <span className="font-head font-extrabold uppercase tracking-widest text-brand">Group {m!.group}</span>
                <span className="font-bold">{gwins} win{gwins === 1 ? '' : 's'}</span>
                <span className="text-soft">·</span>
                <span className="font-bold">{gpos === 1 ? '1st' : gpos === 2 ? '2nd' : gpos === 3 ? '3rd' : `${gpos}th`} in the table</span>
                {gst.complete && gpos > 0 && gpos <= 2 && <><span className="text-soft">·</span><span className="font-head font-extrabold uppercase text-emerald-300">Through to Round of 16</span></>}
              </div>
            ) : next ? (
              <div className="glass-strong flex items-center gap-4 rounded-full px-8 py-3 text-[1.4vw]">
                <span className="font-head font-extrabold uppercase tracking-widest text-brand">Next</span>
                <ArrowRight className="h-[1.5vw] w-[1.5vw] text-brand" />
                <span className="font-bold">{next.round}</span>
                <span className="text-soft">vs</span>
                <span className="font-bold">{nextOpp ? teamTitle(nextOpp) : ''}</span>
                <span className="text-soft">·</span>
                <span className="whitespace-nowrap font-display">{whenLabel(next)}</span>
                {!next.seq && <span className="text-soft">· {next.court}</span>}
              </div>
            ) : null}
          </motion.div>
        </div>

        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/10">
          <motion.div className="h-full bg-brand" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: ms / 1000, ease: 'linear' }} />
        </div>
        {pending > 0 && <div className="absolute bottom-4 right-6 font-head text-sm font-bold uppercase tracking-widest text-soft">+{pending} more</div>}
      </>
    )
  }

  return (
    <AnimatePresence>
      {valid && shout && (
        <motion.div
          key={shout.key}
          className="fixed inset-0 z-50 cursor-pointer overflow-hidden bg-[#0b1530]/85 backdrop-blur-xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45 }}
          onClick={onDone}
          role="alert"
          aria-live="assertive"
        >
          {body}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
