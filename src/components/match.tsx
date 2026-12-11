import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock3, Eye, MapPin, ShieldCheck, Trophy, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Match, Sport } from '../lib/types'
import { sportColor } from '../lib/types'
import { matchById, sideLabel, shortId, teamById, roundLabel, courtLabel } from '../lib/bracket'
import { fmt12 } from '../lib/time'
import { matchStatus, useLive, type Status } from '../lib/live'
import { AvatarStack, SportChip } from './brand'
import { usePresence } from '../lib/usePresence'

export function StatusBadge({ status, compact = false }: { status: Status; compact?: boolean }) {
  if (status === 'live')
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-live/15 px-2.5 py-1 font-head text-[10px] font-extrabold uppercase tracking-widest text-[#ff8a95] ring-1 ring-live/50">
        <span className="live-dot" /> Live
      </span>
    )
  if (status === 'done')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 font-head text-[10px] font-bold uppercase tracking-widest text-soft ring-1 ring-white/10">
        <CheckCircle2 className="h-3 w-3" /> {compact ? 'Done' : 'Finished'}
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-mid/40 px-2.5 py-1 font-head text-[10px] font-bold uppercase tracking-widest text-soft ring-1 ring-white/10">
      <Clock3 className="h-3 w-3" /> Upcoming
    </span>
  )
}

function SideRow({ sport, m, side, win, showPlayers }: { sport: Sport; m: Match; side: 'A' | 'B'; win: boolean | null; showPlayers: boolean }) {
  const { state } = useLive()
  const l = sideLabel(sport, side === 'A' ? m.sideA : m.sideB, matchById(sport), teamById(sport))
  const color = sportColor(sport.id)
  const body = (
    <div className={`flex min-w-0 items-center gap-3 rounded-xl px-2 py-1.5 transition ${win ? 'bg-brand/15 ring-1 ring-brand/50' : win === false ? 'opacity-55' : ''}`}>
      {l.team ? (
        <AvatarStack names={l.team.players.slice(0, 3)} players={state.players} size={30} color={color} />
      ) : (
        <span className="grid h-[30px] w-[30px] place-items-center rounded-full border border-dashed border-white/25 text-[10px] text-soft">?</span>
      )}
      <div className="min-w-0 flex-1">
        <div className={`truncate font-head text-[15px] font-extrabold ${l.pending ? 'text-soft' : 'text-white'}`}>
          {l.team && sport.teamType === 'doubles' ? <span className="mr-1.5 text-brand">{l.team.name}</span> : null}
          {l.team && sport.teamType === 'squad' ? l.team.name : null}
          {!l.team && l.label}
        </div>
        {showPlayers && l.team && (
          <div className="truncate text-xs text-soft">{l.team.players.join(' · ')}</div>
        )}
      </div>
      {win && <Trophy className="h-4 w-4 shrink-0 text-brand" />}
    </div>
  )
  return l.teamId ? <Link to={`/team/${sport.id}/${l.teamId}`} className="block min-w-0 hover:brightness-125">{body}</Link> : body
}

export function MatchCard({ sport, m, showPlayers = true, highlight }: { sport: Sport; m: Match; showPlayers?: boolean; highlight?: boolean }) {
  const { clock } = useLive()
  const status = matchStatus(m, clock)
  const color = sportColor(sport.id)
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className={`glass glass-hover relative overflow-hidden rounded-2xl p-3.5 ${status === 'live' ? 'ring-2 ring-live/60' : ''} ${highlight ? 'ring-2 ring-brand' : ''}`}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: color }} />
      <header className="mb-2 flex flex-wrap items-center gap-2 pl-1.5">
        <SportChip id={sport.id} name={sport.name} small />
        <span className="font-head text-[11px] font-bold uppercase tracking-wider text-soft">
          {roundLabel(m)} · {shortId(m.id)}
        </span>
        <span className="ml-auto"><StatusBadge status={status} compact /></span>
      </header>
      <div className="space-y-1 pl-1">
        <SideRow sport={sport} m={m} side="A" win={m.winner ? m.winner === 'A' : null} showPlayers={showPlayers} />
        <div className="flex items-center gap-2 pl-2">
          <span className="font-display text-sm text-brand">VS</span>
          <span className="h-px flex-1 bg-white/10" />
          {m.score && <span className="rounded-md bg-white/10 px-2 py-0.5 font-head text-xs font-extrabold tabular-nums">{m.score}</span>}
        </div>
        <SideRow sport={sport} m={m} side="B" win={m.winner ? m.winner === 'B' : null} showPlayers={showPlayers} />
      </div>
      <footer className="mt-2 flex items-center gap-3 pl-2 text-xs text-soft">
        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{courtLabel(m)}</span>
        <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{m.seq ? `Match ${m.no} in order` : `${fmt12(m.start)}–${fmt12(m.end)}`}</span>
      </footer>
    </motion.article>
  )
}

export function LiveIndicator() {
  const { meta } = useLive()
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 5000)
    return () => clearInterval(id)
  }, [])
  const ago = Math.max(0, Math.round((Date.now() - meta.updatedAt) / 1000))
  const agoText = ago < 5 ? 'just now' : ago < 60 ? `${ago}s ago` : `${Math.round(ago / 60)} min ago`
  if (!meta.online || (meta.source === 'firebase' && meta.fromCache && meta.loaded))
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/40">
        <WifiOff className="h-3 w-3" /> Offline · last data
      </span>
    )
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/30" title={meta.source === 'local' ? 'Demo data (Firebase not connected yet)' : 'Realtime from Firebase'}>
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
      {meta.source === 'local' ? 'Demo' : 'Live'} · updated {agoText}
    </span>
  )
}

/** "23 watching now" pill. `big` is for the TV; `detail` also shows admins online and total visits. */
export function ViewersPill({ big = false, detail = false }: { big?: boolean; detail?: boolean }) {
  const p = usePresence()
  const { meta } = useLive()
  if (!p || meta.source === 'local') return null
  const title = `${p.watching} on the site now · ${p.admins} admin${p.admins === 1 ? '' : 's'} online${p.visits ? ` · ${p.visits} visits in total` : ''}`
  return (
    <span title={title} className={`inline-flex items-center gap-2 rounded-full bg-white/8 font-semibold text-white ring-1 ring-white/15 ${big ? 'px-4 py-2 text-[1.1vw]' : 'px-2.5 py-1 text-[11px]'}`}>
      <span className="relative flex">
        <Eye className={big ? 'h-[1.3vw] w-[1.3vw] text-brand' : 'h-3.5 w-3.5 text-brand'} />
      </span>
      <motion.span key={p.watching} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-bold tabular-nums">{p.watching}</motion.span>
      <span className="text-soft">watching</span>
      {!detail && p.visits ? <><span className="hidden text-white/25 sm:inline">|</span><span className="hidden tabular-nums sm:inline">{p.visits.toLocaleString()}</span><span className="hidden text-soft sm:inline">visits</span></> : null}
      {detail && (
        <>
          <span className="text-white/25">|</span>
          <ShieldCheck className={big ? 'h-[1.2vw] w-[1.2vw] text-emerald-300' : 'h-3.5 w-3.5 text-emerald-300'} />
          <span className="tabular-nums">{p.admins}</span><span className="text-soft">admin{p.admins === 1 ? '' : 's'}</span>
          {p.visits ? <><span className="text-white/25">|</span><span className="tabular-nums">{p.visits.toLocaleString()}</span><span className="text-soft">visits</span></> : null}
        </>
      )}
    </span>
  )
}

/** Big "watching now" tile for the home page hero. */
export function ViewersTile() {
  const p = usePresence()
  const { meta } = useLive()
  if (meta.source === 'local') return null
  return (
    <div className="glass col-span-2 flex items-center gap-4 rounded-2xl p-4">
      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-live/15 ring-1 ring-live/40">
        <span className="absolute inset-0 animate-ping rounded-full bg-live/20" />
        <Eye className="h-5 w-5 text-live" />
      </span>
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <motion.span key={p?.watching ?? 0} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-4xl tabular-nums">{p ? p.watching : '…'}</motion.span>
          <span className="font-head text-sm font-bold uppercase tracking-widest text-live">watching live</span>
        </div>
        <div className="text-sm text-soft">{p?.visits ? `${p.visits.toLocaleString()} visits so far` : 'People on the site right now'}{p && p.admins ? ` · ${p.admins} admin${p.admins === 1 ? '' : 's'} online` : ''}</div>
      </div>
    </div>
  )
}
