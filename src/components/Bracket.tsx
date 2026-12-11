import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Minus, Plus, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Match, SideRef, Sport } from '../lib/types'
import { sportColor } from '../lib/types'
import { champion, matchById, roundsOf, sideLabel, shortId, teamById } from '../lib/bracket'
import { fmt12 } from '../lib/time'
import { matchStatus, useLive } from '../lib/live'
import { Avatar } from './brand'

const W = 236
const H = 92
const GAP_X = 64
const UNIT = H + 22
const HEAD = 34

interface Node { m: Match; x: number; y: number; col: number }

function layout(full: Sport) {
  // group-stage matches are shown as group tables, not in the tree
  // the 3rd-place match hangs below the tree in the final's column
  const sport = { ...full, matches: full.matches.filter((m) => !m.group && m.round !== '3rd place') }
  const extras = full.matches.filter((m) => !m.group && m.round === '3rd place')
  const rounds = roundsOf(sport)
  const mm = matchById(sport)
  const feeders = (m: Match) => [m.sideA, m.sideB].filter((s): s is NonNullable<SideRef> => s?.type === 'winnerOf').map((s) => mm.get(s.ref)).filter(Boolean) as Match[]
  const fed = new Set(sport.matches.flatMap((m) => feeders(m).map((f) => f.id)))
  const roots = sport.matches.filter((m) => !fed.has(m.id))
  const nodes = new Map<string, Node>()
  let slot = 0
  const place = (m: Match): number => {
    const kids = feeders(m)
    let y: number
    if (!kids.length) y = slot++ * UNIT
    else {
      const ys = kids.map(place)
      y = (Math.min(...ys) + Math.max(...ys)) / 2
    }
    const col = Math.max(0, rounds.indexOf(m.round))
    nodes.set(m.id, { m, x: col * (W + GAP_X), y, col })
    return y
  }
  roots.forEach(place)
  const lastCol = Math.max(0, rounds.length - 1)
  let extraH = 0
  for (const m of extras) {
    const y = slot * UNIT + 30 + extraH
    nodes.set(m.id, { m, x: lastCol * (W + GAP_X), y, col: lastCol })
    extraH += UNIT + 30
  }
  const edges: { from: Node; to: Node }[] = []
  for (const n of nodes.values()) for (const f of feeders(n.m)) edges.push({ from: nodes.get(f.id)!, to: n })
  return { nodes: [...nodes.values()], edges, rounds, width: rounds.length * (W + GAP_X) - GAP_X, height: Math.max(1, slot) * UNIT - 22 + extraH }
}

export function Bracket({ sport, focusTeam, fit }: { sport: Sport; focusTeam?: string; fit?: { w: number; h: number } }) {
  const { state, clock } = useLive()
  const reduce = useReducedMotion()
  const [zoom, setZoom] = useState(1)
  const L = useMemo(() => layout(sport), [sport])
  const mm = matchById(sport)
  const tm = teamById(sport)
  const color = sportColor(sport.id)
  const first = L.rounds[0]
  const champ = champion(sport)
  const trophyW = 170
  const z = fit ? Math.min(fit.w / (L.width + trophyW + 40), fit.h / (L.height + HEAD + 10), 1.6) : zoom

  return (
    <div className="relative">
      <div className={`absolute right-2 top-2 z-10 flex gap-1 no-print ${fit ? 'hidden' : ''}`}>
        <button aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))} className="glass grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15"><Minus className="h-4 w-4" /></button>
        <button aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.15).toFixed(2)))} className="glass grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15"><Plus className="h-4 w-4" /></button>
      </div>
      <div className={`thin-scroll snap-x snap-mandatory pb-4 ${fit ? 'overflow-hidden' : 'overflow-x-auto'}`} style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
        <div style={{ width: (L.width + trophyW + 40) * z, height: (L.height + HEAD) * z }}>
          <div className="relative origin-top-left" style={{ width: L.width + trophyW + 40, height: L.height + HEAD, transform: `scale(${z})` }}>
            {L.rounds.map((r, i) => (
              <div key={r} className="absolute top-0 snap-start font-head text-xs font-extrabold uppercase tracking-[0.25em] text-brand" style={{ left: i * (W + GAP_X) }}>
                {r}
              </div>
            ))}
            <svg className="absolute left-0 overflow-visible" style={{ top: HEAD }} width={L.width} height={L.height} aria-hidden>
              <defs>
                <filter id={`glow-${sport.id}`} x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="3" result="b" />
                  <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
              </defs>
              {L.edges.map(({ from, to }, i) => {
                const x1 = from.x + W
                const y1 = from.y + H / 2
                const x2 = to.x
                const y2 = to.y + H / 2
                const mid = x1 + (x2 - x1) / 2
                const d = `M${x1} ${y1} H${mid} V${y2} H${x2}`
                const won = !!from.m.winner
                return (
                  <motion.path
                    key={i}
                    d={d}
                    fill="none"
                    stroke={won ? '#F58C45' : 'rgba(174,184,218,0.35)'}
                    strokeWidth={won ? 3 : 2}
                    strokeLinejoin="round"
                    filter={won ? `url(#glow-${sport.id})` : undefined}
                    initial={reduce ? false : { pathLength: 0 }}
                    whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, delay: 0.15 + from.col * 0.25, ease: 'easeInOut' }}
                  />
                )
              })}
            </svg>
            {L.nodes.map((n) => {
              const status = matchStatus(n.m, clock)
              const isFinal = n.m.round === 'Final'
              return (
                <motion.div
                  key={n.m.id}
                  initial={reduce ? false : { opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: n.col * 0.2, type: 'spring', stiffness: 200, damping: 22 }}
                  className={`glass absolute rounded-xl px-3 py-2 ${isFinal ? 'ring-2 ring-brand' : ''} ${status === 'live' ? 'ring-2 ring-live/70' : ''}`}
                  style={{ left: n.x, top: n.y + HEAD, width: W, height: H }}
                >
                  {n.m.round === '3rd place' && <div className="absolute -top-6 left-0 font-head text-xs font-extrabold uppercase tracking-[0.25em] text-brand">3rd place</div>}
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-soft">
                    <span className="truncate">{shortId(n.m.id)}{n.m.seq ? '' : ` · ${n.m.court}`}</span>
                    <span className="flex items-center gap-1.5">
                      {status === 'live' && <span className="live-dot" />}
                      {n.m.seq ? (n.m.onCourt ? 'On court' : '') : fmt12(n.m.start)}
                    </span>
                  </div>
                  {(['A', 'B'] as const).map((s) => {
                    const ref = s === 'A' ? n.m.sideA : n.m.sideB
                    const l = sideLabel(sport, ref, mm, tm)
                    const win = n.m.winner === s
                    const lost = !!n.m.winner && !win
                    const bye = ref?.type === 'team' && n.m.round !== first
                    const focus = focusTeam && l.teamId === focusTeam
                    const content = (
                      <div className={`flex h-[30px] items-center gap-2 rounded-md px-1 ${win ? 'bg-brand/20' : ''} ${lost ? 'opacity-45' : ''} ${focus ? 'ring-1 ring-brand' : ''}`}>
                        {l.team ? (
                          <span className="flex -space-x-1.5">
                            {l.team.players.slice(0, 2).map((p) => <Avatar key={p} name={p} photo={state.players[p]?.photo} size={20} color={color} ring={false} />)}
                          </span>
                        ) : null}
                        <span className={`min-w-0 flex-1 truncate text-[13px] font-head font-bold ${l.pending ? 'font-medium text-soft' : ''}`}>
                          {l.team && sport.teamType === 'doubles' && <span className="mr-1 font-extrabold text-brand">{l.team.name}</span>}
                          {l.team ? (sport.teamType === 'doubles' ? l.team.players.map((p) => p.split(' ')[0]).join(' & ') : l.team.name) : l.label}
                        </span>
                        {bye && <span className="rounded bg-white/10 px-1 text-[9px] font-bold uppercase tracking-wider text-soft">bye</span>}
                        {win && <Trophy className="h-3.5 w-3.5 text-brand" />}
                      </div>
                    )
                    return l.teamId ? <Link key={s} to={`/team/${sport.id}/${l.teamId}`} className="block hover:brightness-125">{content}</Link> : <div key={s}>{content}</div>
                  })}
                </motion.div>
              )
            })}
            {/* trophy */}
            {(() => {
              const fin = L.nodes.find((n) => n.m.round === 'Final')
              if (!fin) return null
              return (
                <div className="absolute flex flex-col items-center text-center" style={{ left: L.width + 34, top: fin.y + HEAD - 26, width: trophyW }}>
                  <motion.div animate={champ && !reduce ? { rotate: [0, -6, 6, 0], scale: [1, 1.08, 1] } : {}} transition={{ repeat: Infinity, duration: 2.6 }}>
                    <Trophy className="h-16 w-16 text-brand drop-shadow-[0_0_18px_rgba(245,140,69,.6)]" strokeWidth={1.6} />
                  </motion.div>
                  <div className="mt-1 font-display text-2xl uppercase">{champ ? 'Champions' : 'Champions'}</div>
                  <div className="mt-0.5 text-xs text-soft">{champ ? (sport.teamType === 'doubles' ? `${champ.name} · ${champ.players.join(' & ')}` : champ.name) : 'To be decided'}</div>
                </div>
              )
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}
