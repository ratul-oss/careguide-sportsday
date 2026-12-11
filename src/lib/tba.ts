import type { AppState, Sport } from './types'
import { resolveTeam, teamById } from './bracket'

export const TBA = 'TBA'

/**
 * Public view of the data: for sports marked "to be announced" the team names and players are
 * hidden (each team becomes "TBA"), so the bracket and match times still show. Admins see raw data.
 */
/**
 * Sports played in order: mark the matches and work out which are on court now —
 * the first unplayed matches in fixture order whose teams are known, one per court,
 * never two at once for the same player.
 */
function markSequential(s: Sport): Sport {
  const order = [...s.matches].sort((a, b) => (a.no ?? 0) - (b.no ?? 0) || a.start.localeCompare(b.start))
  const tm = teamById(s)
  const on = new Set<string>()
  const busy = new Set<string>()
  for (const m of order) {
    if (on.size >= s.courts.length) break
    if (m.winner) continue
    const a = resolveTeam(s, m.sideA)
    const b = resolveTeam(s, m.sideB)
    if (!a || !b) continue
    const players = [...(tm.get(a)?.players ?? []), ...(tm.get(b)?.players ?? [])]
    if (players.some((p) => busy.has(p))) continue
    players.forEach((p) => busy.add(p))
    on.add(m.id)
  }
  return { ...s, matches: s.matches.map((m) => ({ ...m, seq: true, onCourt: on.has(m.id) })) }
}

export function maskTba(input: AppState): AppState {
  const state = input.sports.some((s) => s.sequential) ? { ...input, sports: input.sports.map((s) => (s.sequential ? markSequential(s) : s)) } : input
  const hidden = state.sports.filter((s) => s.tba || s.open).map((s) => s.id)
  if (!hidden.length) return state
  const players: AppState['players'] = {}
  for (const [k, p] of Object.entries(state.players)) players[k] = p.sports?.some((x) => hidden.includes(x)) ? { ...p, sports: p.sports.filter((x) => !hidden.includes(x)) } : p
  return {
    ...state,
    players,
    sports: state.sports.map((s) =>
      s.open ? { ...s, teams: [], matches: [] }
        : s.tba ? { ...s, teams: s.teams.map((t) => ({ ...t, name: TBA, players: [] })) }
          : s),
  }
}
