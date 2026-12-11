import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import type { Sport } from '../lib/types'
import { sportColor } from '../lib/types'
import { groupStandings, groupsOf, sideLabel } from '../lib/bracket'
import { fmt12 } from '../lib/time'
import { matchStatus, useLive } from '../lib/live'
import { AvatarStack } from './brand'
import { StatusBadge } from './match'
import { teamTitle } from './Shoutout'

/** Group tables (top two go through) with each group's fixtures underneath. */
export function GroupTables({ sport, compact = false, tv = false }: { sport: Sport; compact?: boolean; tv?: boolean }) {
  const { state, clock } = useLive()
  const color = sportColor(sport.id)
  const groups = groupsOf(sport)
  if (!groups.length) return null
  return (
    <div className={`grid gap-4 ${tv ? 'grid-cols-4' : 'sm:grid-cols-2 xl:grid-cols-4'}`}>
      {groups.map((g, gi) => {
        const st = groupStandings(sport, g)
        const ms = sport.matches.filter((m) => m.group === g).sort((a, b) => (a.no ?? 0) - (b.no ?? 0) || a.start.localeCompare(b.start))
        return (
          <motion.div key={g} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (gi % 4) * 0.06 }} className={`glass relative overflow-hidden rounded-2xl ${tv ? 'p-3' : 'p-4'}`}>
            <span className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
            <div className="mb-2 flex items-center justify-between">
              <div className={`font-display uppercase ${tv ? 'text-[1.5vw]' : 'text-2xl'}`}>Group {g}</div>
              <span className={`font-head font-bold uppercase tracking-wider text-soft ${tv ? 'text-[0.7vw]' : 'text-[11px]'}`}>
                {st.complete ? <span className="inline-flex items-center gap-1 text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Final table</span> : `${st.played}/${st.total} played`}
              </span>
            </div>
            <table className={`w-full table-fixed ${tv ? 'text-[0.85vw]' : 'text-sm'}`}>
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-soft">
                  <th className="w-7 pb-1 font-semibold">#</th>
                  <th className="pb-1 font-semibold">Team</th>
                  <th className="w-7 pb-1 text-center font-semibold">P</th>
                  <th className="w-7 pb-1 text-center font-semibold">W</th>
                  <th className="w-10 pb-1 text-right font-semibold">+/-</th>
                </tr>
              </thead>
              <tbody>
                {st.rows.map((r, i) => {
                  const team = sport.teams.find((t) => t.id === r.teamId)
                  const through = i < 2
                  const title = team ? teamTitle({ team, label: team.name }) : r.teamId
                  return (
                    <tr key={r.teamId} className={`border-t border-white/8 ${through ? '' : 'opacity-70'}`}>
                      <td className="py-1.5">
                        <span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-extrabold ${through ? 'bg-brand text-white' : 'bg-white/10 text-soft'}`}>{i + 1}</span>
                      </td>
                      <td className="py-1.5">
                        <Link to={`/team/${sport.id}/${r.teamId}`} className="flex min-w-0 items-center gap-2 overflow-hidden hover:text-brand">
                          {team && !compact && <AvatarStack names={team.players.slice(0, 2)} players={state.players} size={tv ? 22 : 24} color={color} />}
                          <span className="min-w-0">
                            <span className="block truncate font-head font-extrabold leading-tight">{team?.name ?? r.teamId}</span>
                            {title !== team?.name && <span className="block truncate text-[11px] text-soft">{title}</span>}
                          </span>
                        </Link>
                      </td>
                      <td className="py-1.5 text-center tabular-nums text-soft">{r.p}</td>
                      <td className="py-1.5 text-center font-bold tabular-nums">{r.w}</td>
                      <td className="py-1.5 text-right tabular-nums text-soft">{r.pf - r.pa > 0 ? '+' : ''}{r.pf - r.pa}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!tv && (
              <ul className="mt-3 space-y-1 border-t border-white/10 pt-2 text-xs">
                {ms.map((m) => {
                  const a = sideLabel(sport, m.sideA)
                  const b = sideLabel(sport, m.sideB)
                  const status = matchStatus(m, clock)
                  return (
                    <li key={m.id} className="flex items-center gap-2">
                      <span className="w-14 shrink-0 font-semibold tabular-nums text-soft">{m.seq ? `M${m.no}` : fmt12(m.start)}</span>
                      <span className="min-w-0 flex-1 truncate">
                        <span className={m.winner === 'A' ? 'font-bold text-brand' : ''}>{a.team?.name ?? a.label}</span>
                        <span className="text-soft"> v </span>
                        <span className={m.winner === 'B' ? 'font-bold text-brand' : ''}>{b.team?.name ?? b.label}</span>
                        {m.score && <span className="ml-1 text-soft">· {m.score}</span>}
                      </span>
                      {status === 'live' ? <StatusBadge status={status} compact /> : m.seq ? null : <span className="shrink-0 text-[10px] text-soft">{m.court}</span>}
                    </li>
                  )
                })}
              </ul>
            )}
          </motion.div>
        )
      })}
    </div>
  )
}

/** Short explainer shown above the tables. */
export function GroupsNote() {
  return <p className="mb-4 text-sm text-soft">Everyone plays everyone in their group. The <span className="font-bold text-brand">top two</span> of each group go through to the Round of 16. Ranking: wins, then head-to-head, then points difference.</p>
}

