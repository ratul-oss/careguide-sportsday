import type { AppState, Match, Sport } from './types'
import { matchById, possiblePlayers, shortId, teamById } from './bracket'
import { fmt12, toMin } from './time'

export interface Issue {
  kind: 'player' | 'window' | 'order' | 'court' | 'team'
  message: string
  matchIds: string[]
}

interface Row {
  sport: Sport
  m: Match
  s: number
  e: number
  players: Set<string>
}

/** Everything that is wrong with the current schedule / teams. */
export function findIssues(state: AppState): Issue[] {
  const gap = state.event.minGapMinutes
  const first = toMin(state.event.firstMatch)
  const close = toMin(state.event.closing)
  const rows: Row[] = []
  const issues: Issue[] = []
  for (const sport of state.sports) {
    if (sport.open) continue
    const mm = matchById(sport)
    const tm = teamById(sport)
    for (const m of sport.matches) {
      rows.push({ sport, m, s: toMin(m.start), e: toMin(m.end), players: new Set(possiblePlayers(sport, m, mm, tm)) })
      if (toMin(m.start) < first || toMin(m.end) > close)
        issues.push({ kind: 'window', message: `${m.id} (${fmt12(m.start)}–${fmt12(m.end)}) is outside ${fmt12(state.event.firstMatch)}–${fmt12(state.event.closing)}`, matchIds: [m.id] })
      if (!sport.courts.includes(m.court))
        issues.push({ kind: 'court', message: `${m.id} is on "${m.court}", which is not a ${sport.name} court`, matchIds: [m.id] })
      for (const side of [m.sideA, m.sideB]) {
        if (side?.type !== 'winnerOf') continue
        const f = mm.get(side.ref)
        if (f && toMin(f.end) > toMin(m.start))
          issues.push({ kind: 'order', message: `${m.id} starts before its feeder ${shortId(f.id)} ends`, matchIds: [m.id, f.id] })
      }
    }
    // team size warnings
    for (const t of sport.teams) {
      if (t.players.length < 2) issues.push({ kind: 'team', message: `${sport.name} ${t.name} has only ${t.players.length} player${t.players.length === 1 ? '' : 's'}`, matchIds: [] })
      if (sport.teamType === 'doubles' && t.players.length > 3) issues.push({ kind: 'team', message: `${sport.name} ${t.name} has ${t.players.length} players (max 3)`, matchIds: [] })
    }
  }
  // player overlaps and court double-booking
  rows.sort((a, b) => a.s - b.s)
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i]
      const b = rows[j]
      if (b.s >= a.e + gap) break
      if (a.sport.id === b.sport.id && a.m.court === b.m.court && b.s < a.e)
        issues.push({ kind: 'court', message: `${a.m.court} is double-booked: ${a.m.id} and ${b.m.id}`, matchIds: [a.m.id, b.m.id] })
      const both = [...a.players].filter((p) => b.players.has(p))
      if (both.length) {
        const overlap = b.s < a.e
        issues.push({
          kind: 'player',
          message: `${both.slice(0, 3).join(', ')}${both.length > 3 ? ` +${both.length - 3}` : ''}: ${a.m.id} (${fmt12(a.m.start)}) and ${b.m.id} (${fmt12(b.m.start)}) ${overlap ? 'overlap' : `are less than ${gap} min apart`}`,
          matchIds: [a.m.id, b.m.id],
        })
      }
    }
  }
  return issues
}
