import type { Match, SideRef, Sport, Team } from './types'
import { roundIndex } from './types'
import { fmt12 } from './time'

export const matchById = (sport: Sport) => new Map(sport.matches.map((m) => [m.id, m]))
export const teamById = (sport: Sport) => new Map(sport.teams.map((t) => [t.id, t]))

/** When a match is: "Match 7" for sports played in order, otherwise the clock time. */
export const whenLabel = (m: Match, sport?: Sport) => (m.seq || sport?.sequential ? `Match ${m.no ?? ''}`.trim() : fmt12(m.start))
/** Where: the court, or "next free court" for sports played in order. */
export const courtLabel = (m: Match, sport?: Sport) => (m.seq || sport?.sequential ? (m.onCourt ? 'On court now' : m.waitFor ? `Waiting for players in ${m.waitFor}` : 'Next free court') : m.court)

/** "Group A" for group-stage matches, otherwise the round name. */
export const roundLabel = (m: Match) => (m.group ? `Group ${m.group}` : m.round)

/** Short label used in brackets: "BD R16-3" -> "R16-3", "BD Final" -> "Final". */
export const shortId = (id: string) => id.replace(/^[A-Z]{2}\s+/, '')

// ---------------------------------------------------------------------------
// Group stage
// ---------------------------------------------------------------------------

export interface StandingRow { teamId: string; p: number; w: number; l: number; pf: number; pa: number }
export interface Standing { group: string; rows: StandingRow[]; played: number; total: number; complete: boolean }

/** Group letters used by a sport, in order. */
export const groupsOf = (sport: Sport) => [...new Set(sport.matches.filter((m) => m.group).map((m) => m.group!))].sort()

/** Points from a score like "21-15" or "21–15, 18–21, 21-9"; the bigger total goes to the winner. */
function scorePoints(score: string | null): [number, number] | null {
  if (!score) return null
  const pairs = [...score.matchAll(/(\d+)\s*[-–:]\s*(\d+)/g)].map((x) => [Number(x[1]), Number(x[2])])
  if (!pairs.length) return null
  return pairs.reduce<[number, number]>((acc, [a, b]) => [acc[0] + a, acc[1] + b], [0, 0])
}

const standingsCache = new WeakMap<Sport, Map<string, Standing>>()

/**
 * Group table: most wins first, then head-to-head (two teams level), then points
 * difference, then points scored, then team order.
 */
export function groupStandings(sport: Sport, group: string): Standing {
  let cache = standingsCache.get(sport)
  if (!cache) { cache = new Map(); standingsCache.set(sport, cache) }
  const hit = cache.get(group)
  if (hit) return hit
  const ms = sport.matches.filter((m) => m.group === group)
  const rows = new Map<string, StandingRow>()
  const row = (id: string) => { if (!rows.has(id)) rows.set(id, { teamId: id, p: 0, w: 0, l: 0, pf: 0, pa: 0 }); return rows.get(id)! }
  for (const m of ms) {
    const a = m.sideA?.type === 'team' ? m.sideA.ref : null
    const b = m.sideB?.type === 'team' ? m.sideB.ref : null
    if (a) row(a)
    if (b) row(b)
    if (!a || !b || !m.winner) continue
    const [win, lose] = m.winner === 'A' ? [row(a), row(b)] : [row(b), row(a)]
    win.p++; lose.p++; win.w++; lose.l++
    const pts = scorePoints(m.score)
    if (pts) {
      const hi = Math.max(...pts), lo = Math.min(...pts)
      win.pf += hi; win.pa += lo; lose.pf += lo; lose.pa += hi
    }
  }
  const order = new Map(sport.teams.map((t, i) => [t.id, i]))
  const beat = (x: string, y: string) => ms.some((m) => m.winner && ((m.sideA?.ref === x && m.sideB?.ref === y && m.winner === 'A') || (m.sideA?.ref === y && m.sideB?.ref === x && m.winner === 'B')))
  const list = [...rows.values()]
  list.sort((x, y) => {
    if (y.w !== x.w) return y.w - x.w
    const level = list.filter((r) => r.w === x.w)
    if (level.length === 2) { if (beat(x.teamId, y.teamId)) return -1; if (beat(y.teamId, x.teamId)) return 1 }
    const dx = x.pf - x.pa, dy = y.pf - y.pa
    if (dy !== dx) return dy - dx
    if (y.pf !== x.pf) return y.pf - x.pf
    return (order.get(x.teamId) ?? 0) - (order.get(y.teamId) ?? 0)
  })
  const played = ms.filter((m) => m.winner).length
  const st = { group, rows: list, played, total: ms.length, complete: ms.length > 0 && played === ms.length }
  cache.set(group, st)
  return st
}

/** Matches that must be finished before `m` can be played (feeder matches and whole groups). */
export function feedersOf(sport: Sport, m: Match): Match[] {
  const out: Match[] = []
  for (const s of [m.sideA, m.sideB]) {
    if (s?.type === 'winnerOf' || s?.type === 'loserOf') { const f = sport.matches.find((x) => x.id === s.ref); if (f) out.push(f) }
    if (s?.type === 'group') out.push(...sport.matches.filter((x) => x.group === s.ref))
  }
  return [...new Set(out)]
}

/** Resolve a side to a concrete team if known (directly, or through a decided feeder). */
export function resolveTeam(sport: Sport, side: SideRef, mm = matchById(sport)): string | null {
  if (!side) return null
  if (side.type === 'team') return side.ref
  if (side.type === 'group') {
    const st = groupStandings(sport, side.ref)
    return st.complete ? st.rows[(side.pos ?? 1) - 1]?.teamId ?? null : null
  }
  const feeder = mm.get(side.ref)
  if (!feeder || !feeder.winner) return null
  const wantA = (feeder.winner === 'A') !== (side.type === 'loserOf')
  return resolveTeam(sport, wantA ? feeder.sideA : feeder.sideB, mm)
}

/** Every team that could still arrive in this side. */
export function possibleTeams(sport: Sport, side: SideRef, mm = matchById(sport)): string[] {
  if (!side) return []
  if (side.type === 'team') return [side.ref]
  if (side.type === 'group') {
    const st = groupStandings(sport, side.ref)
    return st.complete ? [st.rows[(side.pos ?? 1) - 1]?.teamId].filter(Boolean) as string[] : st.rows.map((r) => r.teamId)
  }
  const feeder = mm.get(side.ref)
  if (!feeder) return []
  if (feeder.winner) return possibleTeams(sport, (feeder.winner === 'A') !== (side.type === 'loserOf') ? feeder.sideA : feeder.sideB, mm)
  return [...possibleTeams(sport, feeder.sideA, mm), ...possibleTeams(sport, feeder.sideB, mm)]
}

export function possiblePlayers(sport: Sport, m: Match, mm = matchById(sport), tm = teamById(sport)): string[] {
  const set = new Set<string>()
  for (const side of [m.sideA, m.sideB]) {
    for (const tid of possibleTeams(sport, side, mm)) tm.get(tid)?.players.forEach((p) => set.add(p))
  }
  return [...set]
}

export function sideLabel(sport: Sport, side: SideRef, mm = matchById(sport), tm = teamById(sport)) {
  const tid = resolveTeam(sport, side, mm)
  if (tid) return { teamId: tid, team: tm.get(tid) ?? null, label: tm.get(tid)?.name ?? tid, pending: false }
  if (side?.type === 'winnerOf') return { teamId: null, team: null, label: `Winner ${shortId(side.ref)}`, pending: true }
  if (side?.type === 'loserOf') return { teamId: null, team: null, label: `Loser ${shortId(side.ref)}`, pending: true }
  if (side?.type === 'group') return { teamId: null, team: null, label: `${side.pos === 2 ? 'Runner-up' : 'Winner'} Group ${side.ref}`, pending: true }
  return { teamId: null, team: null, label: 'TBD', pending: true }
}

/** Matches that take the winner (or loser) of `matchId`. */
export const childrenOf = (sport: Sport, matchId: string) => {
  const g = sport.matches.find((m) => m.id === matchId)?.group
  const feeds = (s: SideRef) => ((s?.type === 'winnerOf' || s?.type === 'loserOf') && s.ref === matchId) || (!!g && s?.type === 'group' && s.ref === g)
  return sport.matches.filter((m) => feeds(m.sideA) || feeds(m.sideB))
}

/** Downstream matches that already have a result and would be undone if `matchId` changes. */
export function downstreamDecided(sport: Sport, matchId: string): Match[] {
  const out: Match[] = []
  const walk = (id: string) => {
    for (const c of childrenOf(sport, id)) {
      if (c.winner) out.push(c)
      walk(c.id)
    }
  }
  walk(matchId)
  return out
}

/** Set (or clear with winner=null) a result. Clears every decided downstream match. */
export function applyResult(sport: Sport, matchId: string, winner: 'A' | 'B' | null, score: string | null): Sport {
  const m = sport.matches.find((x) => x.id === matchId)
  if (!m) return sport
  const changed = m.winner !== winner
  const clear = new Set(changed ? downstreamDecided(sport, matchId).map((x) => x.id) : [])
  return {
    ...sport,
    matches: sport.matches.map((x) =>
      x.id === matchId ? { ...x, winner, score: winner ? score : null } : clear.has(x.id) ? { ...x, winner: null, score: null } : x,
    ),
  }
}

export function finalOf(sport: Sport): Match | undefined {
  return sport.matches.find((m) => m.round === 'Final') ?? [...sport.matches].sort((a, b) => roundIndex(b.round) - roundIndex(a.round))[0]
}

export function champion(sport: Sport): Team | null {
  const f = finalOf(sport)
  if (!f?.winner) return null
  const tid = resolveTeam(sport, f.winner === 'A' ? f.sideA : f.sideB)
  return sport.teams.find((t) => t.id === tid) ?? null
}

/** Rounds present in a sport, in play order. */
export const roundsOf = (sport: Sport) =>
  [...new Set(sport.matches.map((m) => m.round))].sort((a, b) => roundIndex(a) - roundIndex(b))

/** Does this team start in a later round than the sport's first round (i.e. got a bye)? */
export function hasBye(sport: Sport, teamId: string) {
  const first = roundsOf(sport)[0]
  const m = sport.matches.find((x) => x.sideA?.type === 'team' && x.sideA.ref === teamId || x.sideB?.type === 'team' && x.sideB.ref === teamId)
  return !!m && m.round !== first
}

/** A team's path: the matches it has played or could play, in round order. */
export function teamPath(sport: Sport, teamId: string): Match[] {
  const mm = matchById(sport)
  return sport.matches
    .filter((m) => [m.sideA, m.sideB].some((s) => possibleTeams(sport, s, mm).includes(teamId)))
    .sort((a, b) => roundIndex(a.round) - roundIndex(b.round))
}

// ---------------------------------------------------------------------------
// Bracket generation for a new draw
// ---------------------------------------------------------------------------

const roundNameForTeams = (n: number) =>
  n === 2 ? 'Final' : n === 4 ? 'Semi-final' : n === 8 ? 'Quarter-final' : n === 16 ? 'Round of 16' : `Round of ${n}`
const roundCode = (name: string) =>
  name === 'Final' ? 'Final' : name === 'Semi-final' ? 'SF' : name === 'Quarter-final' ? 'QF' : name === 'Round 1' ? 'R1' : 'R' + name.replace(/\D/g, '')

/**
 * Build a knockout bracket for `teamIds` (in draw order).
 * P = next power of 2 >= teams. Round 1 has teams - P/2 matches; the other teams get byes
 * into the next round. Round 1 winners are spread evenly across next-round slots.
 * Times are left blank (start = end = firstMatch) — run the scheduler afterwards.
 */
export function generateBracket(sportId: string, teamIds: string[], court: string, at = '06:10'): Match[] {
  const n = teamIds.length
  if (n < 2) return []
  let P = 1
  while (P < n) P *= 2
  const blank = { court, start: at, end: at, winner: null, score: null } as const
  const matches: Match[] = []
  const id = (code: string, i: number) => (code === 'Final' ? `${sportId} Final` : `${sportId} ${code}-${i + 1}`)

  // "entries" for the first full round (P/2 slots when P == n it is just the teams)
  let entries: SideRef[]
  if (P === n) {
    entries = teamIds.map((t) => ({ type: 'team', ref: t }))
  } else {
    const r1 = n - P / 2
    const slots = P / 2 // slots in the next round
    const r1Teams = teamIds.slice(0, r1 * 2)
    const byeTeams = teamIds.slice(r1 * 2)
    const r1Pos = new Set<number>()
    for (let i = 0; i < r1; i++) r1Pos.add(Math.floor((i * slots) / r1))
    entries = []
    let ri = 0
    let bi = 0
    for (let s = 0; s < slots; s++) {
      if (r1Pos.has(s)) {
        const mid = id('R1', ri)
        matches.push({ id: mid, round: 'Round 1', sideA: { type: 'team', ref: r1Teams[ri * 2] }, sideB: { type: 'team', ref: r1Teams[ri * 2 + 1] }, ...blank })
        entries.push({ type: 'winnerOf', ref: mid })
        ri++
      } else {
        entries.push({ type: 'team', ref: byeTeams[bi++] })
      }
    }
  }
  // Pair entries round by round up to the final
  let size = entries.length
  while (size >= 2) {
    const name = roundNameForTeams(size)
    const code = roundCode(name)
    const next: SideRef[] = []
    for (let i = 0; i < size / 2; i++) {
      const mid = id(code, i)
      matches.push({ id: mid, round: name, sideA: entries[i * 2], sideB: entries[i * 2 + 1], ...blank })
      next.push({ type: 'winnerOf', ref: mid })
    }
    entries = next
    size = entries.length
  }
  return matches
}

/** Every slot that holds a team directly (the draw positions an admin can rearrange). */
export function drawSlots(sport: Sport) {
  const slots: { matchId: string; side: 'sideA' | 'sideB'; teamId: string; round: string }[] = []
  for (const m of [...sport.matches].sort((a, b) => roundIndex(a.round) - roundIndex(b.round))) {
    for (const side of ['sideA', 'sideB'] as const) {
      const s = m[side]
      if (s?.type === 'team') slots.push({ matchId: m.id, side, teamId: s.ref, round: m.round })
    }
  }
  return slots
}

/** Replace the team in every slot following a mapping old -> new (used for swaps and random draws). */
export function remapDraw(sport: Sport, assign: Map<string, string>): Sport {
  return {
    ...sport,
    matches: sport.matches.map((m) => {
      const fix = (s: SideRef, side: 'sideA' | 'sideB'): SideRef =>
        s?.type === 'team' && assign.has(`${m.id}|${side}`) ? { type: 'team', ref: assign.get(`${m.id}|${side}`)! } : s
      return { ...m, sideA: fix(m.sideA, 'sideA'), sideB: fix(m.sideB, 'sideB'), winner: null, score: null }
    }),
  }
}
