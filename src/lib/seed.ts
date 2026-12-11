import raw from '../data/seed-data.json'
import photoMap from '../data/photo-map.json'
import type { AppState, Player, Sport } from './types'

/** Build the initial state from seed-data.json + photos taken from the staff directory. */
export function seedState(): AppState {
  const sports = (raw.sports as unknown as Sport[]).map((s, i) => ({
    ...s,
    order: i,
    teams: s.teams.map((t, j) => ({ ...t, order: j, locked: false })),
    matches: s.matches.map((m) => ({ ...m, pinned: false })),
  }))
  const players: Record<string, Player> = {}
  for (const s of sports)
    for (const t of s.teams)
      for (const p of t.players) {
        players[p] ??= { name: p, sports: [] }
        if (!players[p].sports!.includes(s.id)) players[p].sports!.push(s.id)
      }
  // players signed up for a sport but not yet in a team (they show in the admin pool)
  const regs = ((raw as { registrations?: Record<string, string[]> }).registrations ?? {})
  for (const [sid, names] of Object.entries(regs))
    for (const p of names) {
      players[p] ??= { name: p, sports: [] }
      if (!players[p].sports!.includes(sid)) players[p].sports!.push(sid)
    }
  for (const [name, photo] of Object.entries(photoMap as Record<string, string>)) if (players[name]) players[name].photo = photo
  return { event: raw.event as AppState['event'], sports, players }
}
