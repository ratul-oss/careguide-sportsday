import type { AppState, Match, Sport, Team } from './types'
import { drawSlots, generateBracket, remapDraw } from './bracket'
import { fromMin, toMin } from './time'

const mapSport = (st: AppState, id: string, fn: (s: Sport) => Sport): AppState => ({ ...st, sports: st.sports.map((s) => (s.id === id ? fn(s) : s)) })

export function shuffle<T>(arr: T[], rand = Math.random): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Players registered for a sport who are not in any of its teams. */
export function poolOf(st: AppState, sportId: string) {
  const sport = st.sports.find((s) => s.id === sportId)!
  const inTeams = new Set(sport.teams.flatMap((t) => t.players))
  return Object.values(st.players).filter((p) => p.sports?.includes(sportId) && !inTeams.has(p.name)).map((p) => p.name).sort()
}

/** Move a player into a team (or to the pool when toTeam is null). */
export function movePlayer(st: AppState, sportId: string, name: string, toTeam: string | null): AppState {
  const next = mapSport(st, sportId, (s) => ({
    ...s,
    teams: s.teams.map((t) => {
      const without = t.players.filter((p) => p !== name)
      return t.id === toTeam ? { ...t, players: [...without, name] } : { ...t, players: without }
    }),
  }))
  const p = next.players[name]
  if (p && !p.sports?.includes(sportId)) next.players = { ...next.players, [name]: { ...p, sports: [...(p.sports ?? []), sportId] } }
  return next
}

export function addPlayer(st: AppState, name: string, sports: string[]): AppState {
  const n = name.trim().replace(/\s+/g, ' ')
  if (!n) return st
  const cur = st.players[n]
  return { ...st, players: { ...st.players, [n]: { ...(cur ?? { name: n }), name: n, sports: [...new Set([...(cur?.sports ?? []), ...sports])] } } }
}

export function setPlayerSports(st: AppState, name: string, sports: string[]): AppState {
  const p = st.players[name]
  if (!p) return st
  // leaving a sport also removes the player from its teams
  let next: AppState = { ...st, players: { ...st.players, [name]: { ...p, sports } } }
  for (const s of st.sports) if (!sports.includes(s.id)) next = mapSport(next, s.id, (sp) => ({ ...sp, teams: sp.teams.map((t) => ({ ...t, players: t.players.filter((x) => x !== name) })) }))
  return next
}

export function renamePlayer(st: AppState, from: string, to: string): AppState {
  const n = to.trim().replace(/\s+/g, ' ')
  if (!n || n === from || st.players[n]) return st
  const players = { ...st.players }
  const p = players[from]
  delete players[from]
  players[n] = { ...p, name: n }
  return {
    ...st,
    players,
    sports: st.sports.map((s) => ({ ...s, teams: s.teams.map((t) => ({ ...t, players: t.players.map((x) => (x === from ? n : x)) })) })),
  }
}

export function removePlayer(st: AppState, name: string): AppState {
  const players = { ...st.players }
  delete players[name]
  return { ...st, players, sports: st.sports.map((s) => ({ ...s, teams: s.teams.map((t) => ({ ...t, players: t.players.filter((x) => x !== name) })) })) }
}

export function addTeam(st: AppState, sportId: string): AppState {
  return mapSport(st, sportId, (s) => {
    const nums = s.teams.map((t) => Number(t.id.split('-').pop()) || 0)
    const n = Math.max(0, ...nums) + 1
    const id = s.teamType === 'doubles' ? `${s.id}-${String(n).padStart(2, '0')}` : `${s.id}-${n}`
    const team: Team = { id, name: s.teamType === 'doubles' ? id : `New squad ${n}`, players: [], locked: false }
    return { ...s, teams: [...s.teams, team] }
  })
}

export function updateTeam(st: AppState, sportId: string, teamId: string, patch: Partial<Team>): AppState {
  return mapSport(st, sportId, (s) => ({ ...s, teams: s.teams.map((t) => (t.id === teamId ? { ...t, ...patch } : t)) }))
}

export function deleteTeam(st: AppState, sportId: string, teamId: string): AppState {
  return mapSport(st, sportId, (s) => ({ ...s, teams: s.teams.filter((t) => t.id !== teamId) }))
}

export function reorderTeams(st: AppState, sportId: string, ids: string[]): AppState {
  return mapSport(st, sportId, (s) => ({ ...s, teams: ids.map((id) => s.teams.find((t) => t.id === id)!).filter(Boolean) }))
}

/** Re-pair players of unlocked teams + the pool. Locked teams are left exactly as they are. */
export function shuffleUnlocked(st: AppState, sportId: string): AppState {
  const sport = st.sports.find((s) => s.id === sportId)!
  const unlocked = sport.teams.filter((t) => !t.locked)
  const bag = shuffle([...unlocked.flatMap((t) => t.players), ...poolOf(st, sportId)])
  const size = (t: Team) => (sport.teamType === 'doubles' ? Math.max(2, Math.min(3, t.players.length || 2)) : Math.max(t.players.length, 1))
  const refill = new Map<string, string[]>()
  for (const t of unlocked) refill.set(t.id, bag.splice(0, size(t)))
  return mapSport(st, sportId, (s) => ({ ...s, teams: s.teams.map((t) => (refill.has(t.id) ? { ...t, players: refill.get(t.id)! } : t)) }))
}

export function updateSport(st: AppState, sportId: string, patch: Partial<Sport>): AppState {
  return mapSport(st, sportId, (s) => ({ ...s, ...patch }))
}

// ---------------------------------------------------------------------------
// Draw
// ---------------------------------------------------------------------------

/** Teams that exist but are not placed in the bracket, and slots that point at deleted teams. */
export function drawHealth(sport: Sport) {
  const slots = drawSlots(sport)
  const placed = new Set(slots.map((s) => s.teamId))
  const ids = new Set(sport.teams.map((t) => t.id))
  return {
    unplaced: sport.teams.filter((t) => !placed.has(t.id)).map((t) => t.id),
    orphanSlots: slots.filter((s) => !ids.has(s.teamId)),
    sizeMismatch: slots.length !== sport.teams.length,
  }
}

/** Put team `teamId` into slot `slotKey` (matchId|side); swaps if the team was already placed. */
export function placeInSlot(st: AppState, sportId: string, slotKey: string, teamId: string): AppState {
  return mapSport(st, sportId, (s) => {
    const slots = drawSlots(s)
    const target = slots.find((x) => `${x.matchId}|${x.side}` === slotKey)
    if (!target) return s
    const from = slots.find((x) => x.teamId === teamId)
    const assign = new Map<string, string>([[slotKey, teamId]])
    if (from) assign.set(`${from.matchId}|${from.side}`, target.teamId)
    return remapDraw(s, assign)
  })
}

/** Random draw: locked teams keep their slot, everyone else is shuffled into the remaining slots. */
export function randomDraw(st: AppState, sportId: string): AppState {
  return mapSport(st, sportId, (s) => {
    const locked = new Set(s.teams.filter((t) => t.locked).map((t) => t.id))
    const slots = drawSlots(s)
    const free = slots.filter((x) => !locked.has(x.teamId))
    const pool = shuffle(free.map((x) => x.teamId))
    const assign = new Map(free.map((x, i) => [`${x.matchId}|${x.side}`, pool[i]]))
    return remapDraw(s, assign)
  })
}

/** Build a brand-new bracket for the current team list (used when teams were added/removed). */
export function rebuildBracket(st: AppState, sportId: string, randomise: boolean): AppState {
  return mapSport(st, sportId, (s) => {
    const ids = s.teams.map((t) => t.id)
    const order = randomise ? shuffle(ids) : ids
    const ms = generateBracket(s.id, order, s.courts[0] ?? 'Court 1', st.event.firstMatch).map((m) => ({ ...m, end: fromMin(toMin(m.start) + s.matchMinutes) }))
    return { ...s, matches: ms }
  })
}

/** Manual schedule edit of one match (pins it). */
export function moveMatch(st: AppState, sportId: string, matchId: string, patch: Partial<Pick<Match, 'court' | 'start' | 'pinned'>>): AppState {
  return mapSport(st, sportId, (s) => ({
    ...s,
    matches: s.matches.map((m) => {
      if (m.id !== matchId) return m
      const start = patch.start ?? m.start
      return { ...m, ...patch, start, end: fromMin(toMin(start) + s.matchMinutes), pinned: patch.pinned ?? (patch.start || patch.court ? true : m.pinned) }
    }),
  }))
}
