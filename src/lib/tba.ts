import type { AppState } from './types'

export const TBA = 'TBA'

/**
 * Public view of the data: for sports marked "to be announced" the team names and players are
 * hidden (each team becomes "TBA"), so the bracket and match times still show. Admins see raw data.
 */
export function maskTba(state: AppState): AppState {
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
