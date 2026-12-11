import type { Match, SideRef } from './types'

/**
 * Badminton 2026: 25 teams in 8 groups (A–G of three, H of four), top two go through.
 * Match numbers and pairings follow the organisers' published 42-match fixture exactly.
 * Team n = `${sportId}-${nn}`. Times are blank here: run the scheduler afterwards.
 */
export const GROUPS: Record<string, number[]> = {
  A: [1, 4, 3], B: [2, 5, 6], C: [7, 8, 9], D: [10, 11, 12],
  E: [13, 14, 15], F: [16, 17, 18], G: [19, 20, 21], H: [22, 23, 24, 25],
}

const GROUP_MATCHES: [number, string, number, number][] = [
  // Changed on request from the original list: BD-02 and BD-04 swapped groups so Team 1 (the Country
  // Manager's team) opens the day against BD-04; M1/M3 and M2/M5 swapped so BD-25 does not play match 2
  [1, 'A', 1, 4], [2, 'C', 7, 8], [3, 'H', 22, 23], [4, 'B', 2, 5], [5, 'H', 24, 25], [6, 'D', 10, 11],
  [7, 'E', 13, 14], [8, 'F', 16, 17], [9, 'G', 19, 20], [10, 'H', 22, 24], [11, 'H', 23, 25], [12, 'A', 4, 3],
  [13, 'B', 5, 6], [14, 'C', 8, 9], [15, 'D', 11, 12], [16, 'E', 14, 15], [17, 'F', 17, 18], [18, 'G', 20, 21],
  [19, 'H', 22, 25], [20, 'H', 23, 24], [21, 'A', 1, 3], [22, 'B', 2, 6], [23, 'C', 7, 9], [24, 'D', 10, 12],
  [25, 'E', 13, 15], [26, 'F', 16, 18], [27, 'G', 19, 21],
]

// [no, round, sideA, sideB] — "A1" = winner of group A, "B2" = runner-up of group B, "W28" = winner of M28
const KNOCKOUT: [number, string, string, string][] = [
  [28, 'Round of 16', 'A1', 'B2'], [29, 'Round of 16', 'C1', 'D2'], [30, 'Round of 16', 'E1', 'F2'], [31, 'Round of 16', 'G1', 'H2'],
  [32, 'Round of 16', 'B1', 'A2'], [33, 'Round of 16', 'D1', 'C2'], [34, 'Round of 16', 'F1', 'E2'], [35, 'Round of 16', 'H1', 'G2'],
  [36, 'Quarter-final', 'W28', 'W29'], [37, 'Quarter-final', 'W30', 'W31'], [38, 'Quarter-final', 'W32', 'W33'], [39, 'Quarter-final', 'W34', 'W35'],
  [40, 'Semi-final', 'W36', 'W37'], [41, 'Semi-final', 'W38', 'W39'],
  [42, 'Final', 'W40', 'W41'],
]

export function buildGroupFixture(sportId: string, court: string, at: string): Match[] {
  const id = (n: number) => `${sportId} M${n}`
  const team = (n: number): SideRef => ({ type: 'team', ref: `${sportId}-${String(n).padStart(2, '0')}` })
  const side = (code: string): SideRef =>
    code.startsWith('W') ? { type: 'winnerOf', ref: id(Number(code.slice(1))) } : { type: 'group', ref: code[0], pos: Number(code[1]) }
  const blank = { court, start: at, end: at, winner: null, score: null, pinned: false } as const
  return [
    ...GROUP_MATCHES.map(([no, g, a, b]): Match => ({ id: id(no), no, round: 'Group stage', group: g, sideA: team(a), sideB: team(b), ...blank })),
    ...KNOCKOUT.map(([no, round, a, b]): Match => ({ id: id(no), no, round, sideA: side(a), sideB: side(b), ...blank })),
  ]
}
