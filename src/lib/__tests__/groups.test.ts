import { describe, expect, it } from 'vitest'
import type { Sport } from '../types'
import { applyResult, childrenOf, downstreamDecided, groupStandings, possibleTeams, resolveTeam, sideLabel } from '../bracket'
import { buildGroupFixture, GROUPS } from '../groupFixture'

function sport(): Sport {
  const teams = Array.from({ length: 25 }, (_, i) => {
    const id = `BD-${String(i + 1).padStart(2, '0')}`
    return { id, name: id, players: [`P${i + 1}a`, `P${i + 1}b`] }
  })
  return { id: 'BD', name: 'Badminton', venue: 'Hall', format: '', teamType: 'doubles', matchMinutes: 12, courts: ['Court 1', 'Court 2'], teams, matches: buildGroupFixture('BD', 'Court 1', '06:10') }
}

describe('25-team group fixture', () => {
  const s = sport()
  it('has 27 group matches and 15 knockout matches', () => {
    expect(s.matches.filter((m) => m.group)).toHaveLength(27)
    expect(s.matches.filter((m) => !m.group)).toHaveLength(15)
    expect(s.matches.find((m) => m.id === 'BD M42')!.round).toBe('Final')
  })
  it('every pair in a group meets exactly once', () => {
    for (const [g, nums] of Object.entries(GROUPS)) {
      const ms = s.matches.filter((m) => m.group === g)
      expect(ms).toHaveLength((nums.length * (nums.length - 1)) / 2)
      const pairs = new Set(ms.map((m) => [m.sideA!.ref, m.sideB!.ref].sort().join('|')))
      expect(pairs.size).toBe(ms.length)
    }
  })
  it('round of 16 waits for the group, then resolves winner and runner-up', () => {
    let x = s
    const m28 = () => x.matches.find((m) => m.id === 'BD M28')!
    expect(sideLabel(x, m28().sideA).label).toBe('Winner Group A')
    expect(possibleTeams(x, m28().sideA).sort()).toEqual(['BD-01', 'BD-02', 'BD-03'])
    x = applyResult(x, 'BD M1', 'A', '21-15') // 1 beats 2
    x = applyResult(x, 'BD M12', 'B', '18-21') // 3 beats 2
    expect(resolveTeam(x, m28().sideA)).toBeNull()
    x = applyResult(x, 'BD M21', 'A', '21-10') // 1 beats 3
    const st = groupStandings(x, 'A')
    expect(st.complete).toBe(true)
    expect(st.rows.map((r) => r.teamId)).toEqual(['BD-01', 'BD-03', 'BD-02'])
    expect(resolveTeam(x, m28().sideA)).toBe('BD-01')
    const m32 = x.matches.find((m) => m.id === 'BD M32')!
    expect(resolveTeam(x, m32.sideB)).toBe('BD-03')
  })
  it('changing a group result clears dependent knockout results', () => {
    let x = s
    x = applyResult(x, 'BD M1', 'A', '21-15')
    x = applyResult(x, 'BD M12', 'B', '18-21')
    x = applyResult(x, 'BD M21', 'A', '21-10')
    expect(childrenOf(x, 'BD M1').map((m) => m.id).sort()).toEqual(['BD M28', 'BD M32'])
    x = applyResult(x, 'BD M28', 'A', '21-12')
    expect(downstreamDecided(x, 'BD M1').map((m) => m.id)).toContain('BD M28')
    x = applyResult(x, 'BD M1', 'B', '15-21')
    expect(x.matches.find((m) => m.id === 'BD M28')!.winner).toBeNull()
  })
  it('three-way tie falls back to points difference', () => {
    let x = s
    x = applyResult(x, 'BD M1', 'A', '21-19') // 1 beats 2 (+2)
    x = applyResult(x, 'BD M12', 'A', '21-5') // 2 beats 3 (+16)
    x = applyResult(x, 'BD M21', 'B', '10-21') // 3 beats 1 (+11)
    // 1: +2 -11 = -9 · 2: -2 +16 = +14 · 3: -16 +11 = -5
    expect(groupStandings(x, 'A').rows.map((r) => r.teamId)).toEqual(['BD-02', 'BD-03', 'BD-01'])
  })
})

import { maskTba } from '../tba'
describe('played in order (no times)', () => {
  const s0 = { ...sport(), sequential: true }
  const state = (s: Sport) => ({ event: {} as never, players: {}, sports: [s] })
  const onCourt = (s: Sport) => maskTba(state(s)).sports[0].matches.filter((m) => m.onCourt).map((m) => m.no).sort((a, b) => a! - b!)
  it('first two unplayed matches are on court (one per court)', () => {
    expect(onCourt(s0)).toEqual([1, 2])
  })
  it('the queue moves up when a result is saved', () => {
    expect(onCourt(applyResult(s0, 'BD M1', 'A', '21-10'))).toEqual([2, 3])
  })
  it('never puts the same player on two courts', () => {
    // after M1 (1v2) and M2 (24v25), next in line are M3 (22v23) and M4 (4v5)
    let x = applyResult(s0, 'BD M1', 'A', '21-10')
    x = applyResult(x, 'BD M2', 'A', '21-10')
    expect(onCourt(x)).toEqual([3, 4])
  })
})
