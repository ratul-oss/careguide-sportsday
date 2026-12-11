import type { AppState, Match, Sport } from './types'
import { roundIndex } from './types'
import { fromMin, toMin } from './time'
import { feedersOf, matchById, possiblePlayers, teamById } from './bracket'

export interface Placement {
  sportId: string
  matchId: string
  court: string
  start: number
  end: number
}

export interface ScheduleResult {
  placements: Map<string, Placement> // key = match id
  finish: number // minute of day the last match ends
  unplaced: string[]
  seed: number
}

interface Job {
  sport: Sport
  match: Match
  dur: number
  players: string[]
  feeders: string[]
  fixed: boolean
}

// Small deterministic PRNG (mulberry32)
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildJobs(state: AppState): Job[] {
  const jobs: Job[] = []
  for (const sport of state.sports) {
    if (sport.open || sport.sequential) continue // no clock times to plan
    const mm = matchById(sport)
    const tm = teamById(sport)
    for (const match of sport.matches) {
      const feeders = feedersOf(sport, match).map((f) => f.id)
      jobs.push({
        sport,
        match,
        dur: sport.matchMinutes,
        // Once a result is in, possibleTeams() follows the real winner, so later rounds free up.
        players: possiblePlayers(sport, match, mm, tm),
        feeders,
        // Pinned matches and matches that already have a result keep their slot.
        fixed: !!match.pinned || !!match.winner,
      })
    }
  }
  return jobs
}

/** One greedy list-scheduling pass. seed 0 = plain order, other seeds = randomised tie-break. */
export function scheduleOnce(state: AppState, seed = 0, jobs = buildJobs(state)): ScheduleResult {
  const gap = state.event.minGapMinutes
  const first = toMin(state.event.firstMatch)
  const rand = rng(seed)
  const key = new Map<string, number>()
  // Matches with a fixture number (M1, M2, ...) keep that order; others go round by round.
  const base = (m: Match) => (m.no ? m.no / 100 : roundIndex(m.round))
  for (const j of jobs) key.set(j.match.id, seed === 0 || j.match.no ? base(j.match) : roundIndex(j.match.round) * 0.5 + rand() * 2)

  const placements = new Map<string, Placement>()
  const playerBusy = new Map<string, [number, number][]>()
  const courtBusy = new Map<string, [number, number][]>() // key sportId|court
  const points = new Set<number>()

  const occupy = (j: Job, court: string, start: number) => {
    const end = start + j.dur
    placements.set(j.match.id, { sportId: j.sport.id, matchId: j.match.id, court, start, end })
    for (const p of j.players) {
      if (!playerBusy.has(p)) playerBusy.set(p, [])
      playerBusy.get(p)!.push([start, end])
    }
    const ck = `${j.sport.id}|${court}`
    if (!courtBusy.has(ck)) courtBusy.set(ck, [])
    courtBusy.get(ck)!.push([start, end])
    points.add(end)
    points.add(end + gap)
  }

  // Fixed matches first, exactly where they are.
  for (const j of jobs) if (j.fixed) occupy(j, j.match.court, toMin(j.match.start))

  const free = (iv: [number, number][] | undefined, a: number, b: number) => !iv || iv.every(([s, e]) => e <= a || s >= b)

  let pending = jobs.filter((j) => !j.fixed)
  let t = first
  let guard = 0
  while (pending.length && guard++ < 5000) {
    const ready = pending.filter((j) => j.feeders.every((f) => placements.has(f) && placements.get(f)!.end <= t))
    ready.sort((a, b) => key.get(a.match.id)! - key.get(b.match.id)! || b.players.length - a.players.length)
    const placedNow: Job[] = []
    for (const j of ready) {
      const playersOk = j.players.every((p) => free(playerBusy.get(p), t - gap, t + j.dur + gap))
      if (!playersOk) continue
      const court = j.sport.courts.find((c) => free(courtBusy.get(`${j.sport.id}|${c}`), t, t + j.dur))
      if (!court) continue
      occupy(j, court, t)
      placedNow.push(j)
    }
    if (placedNow.length) pending = pending.filter((j) => !placedNow.includes(j))
    // Jump to the next moment something frees up.
    const next = [...points].filter((p) => p > t).sort((a, b) => a - b)[0]
    if (next === undefined) {
      if (placedNow.length) continue
      t += 1 // nothing scheduled yet that frees up; step forward
    } else t = next
    if (t > 24 * 60) break
  }
  const finish = Math.max(0, ...[...placements.values()].map((p) => p.end))
  return { placements, finish, unplaced: pending.map((j) => j.match.id), seed }
}

/** Run many randomised passes and keep the one that finishes earliest. */
export function schedule(state: AppState, runs = 2000): ScheduleResult {
  const jobs = buildJobs(state)
  let best: ScheduleResult | null = null
  for (let s = 0; s < runs; s++) {
    const r = scheduleOnce(state, s, jobs)
    if (!best || r.unplaced.length < best.unplaced.length || (r.unplaced.length === best.unplaced.length && r.finish < best.finish)) best = r
  }
  return best!
}

/** Apply a schedule result to a state (returns a new state). */
export function applySchedule(state: AppState, res: ScheduleResult): AppState {
  return {
    ...state,
    sports: state.sports.map((s) => ({
      ...s,
      matches: s.matches.map((m) => {
        const p = res.placements.get(m.id)
        return p ? { ...m, court: p.court, start: fromMin(p.start), end: fromMin(p.end) } : m
      }),
    })),
  }
}

export interface ScheduleDiff {
  matchId: string
  sportId: string
  round: string
  from: { court: string; start: string }
  to: { court: string; start: string }
  delta: number // minutes moved
}

export function diffSchedules(before: AppState, after: AppState): ScheduleDiff[] {
  const out: ScheduleDiff[] = []
  for (const s of after.sports) {
    const old = before.sports.find((x) => x.id === s.id)
    for (const m of s.matches) {
      const o = old?.matches.find((x) => x.id === m.id)
      if (!o) continue
      if (o.start !== m.start || o.court !== m.court)
        out.push({ matchId: m.id, sportId: s.id, round: m.round, from: { court: o.court, start: o.start }, to: { court: m.court, start: m.start }, delta: toMin(m.start) - toMin(o.start) })
    }
  }
  return out.sort((a, b) => toMin(a.to.start) - toMin(b.to.start))
}
