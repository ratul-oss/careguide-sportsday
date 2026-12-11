import { describe, expect, it } from 'vitest'
import { seedState } from '../seed'
import { applySchedule, schedule } from '../scheduler'
import { findIssues } from '../clashes'
import { generateBracket } from '../bracket'
import { toMin } from '../time'

describe('scheduler on seed-data.json', () => {
  const state = seedState()
  const res = schedule(state, 400)
  const next = applySchedule(state, res)

  it('places every match', () => {
    expect(res.unplaced).toEqual([])
    const total = state.sports.reduce((n, s) => n + s.matches.length, 0)
    expect(res.placements.size).toBe(total)
  })

  it('has zero clashes and stays inside the day', () => {
    const issues = findIssues(next).filter((i) => i.kind !== 'team')
    expect(issues).toEqual([])
  })

  it('respects dependencies', () => {
    for (const s of next.sports)
      for (const m of s.matches)
        for (const side of [m.sideA, m.sideB])
          if (side?.type === 'winnerOf') {
            const f = s.matches.find((x) => x.id === side.ref)!
            expect(toMin(f.end)).toBeLessThanOrEqual(toMin(m.start))
          }
  })

  it('finishes by closing time', () => {
    expect(res.finish).toBeLessThanOrEqual(toMin(state.event.closing))
  })

  it('the published seed schedule itself is clash-free', () => {
    expect(findIssues(state).filter((i) => i.kind !== 'team')).toEqual([])
  })
})

describe('bracket generation', () => {
  it('22 teams: 6 Round 1 matches, 16 byes-or-winners into Round of 16', () => {
    const ids = Array.from({ length: 22 }, (_, i) => `T${i}`)
    const ms = generateBracket('BD', ids, 'Court 1')
    expect(ms.filter((m) => m.round === 'Round 1')).toHaveLength(6)
    expect(ms.filter((m) => m.round === 'Round of 16')).toHaveLength(8)
    expect(ms.filter((m) => m.round === 'Final')).toHaveLength(1)
    expect(ms).toHaveLength(21)
    // no Round of 16 match gets two Round 1 winners when it can be avoided
    for (const m of ms.filter((x) => x.round === 'Round of 16'))
      expect([m.sideA, m.sideB].filter((s) => s?.type === 'winnerOf').length).toBeLessThanOrEqual(1)
  })
  it('7 teams: 3 Round 1 matches then semis', () => {
    const ms = generateBracket('TT', Array.from({ length: 7 }, (_, i) => `T${i}`), 'Table 1')
    expect(ms.filter((m) => m.round === 'Round 1')).toHaveLength(3)
    expect(ms.filter((m) => m.round === 'Semi-final')).toHaveLength(2)
  })
  it('8 teams: straight quarter-finals', () => {
    const ms = generateBracket('BL', Array.from({ length: 8 }, (_, i) => `T${i}`), 'Table A')
    expect(ms.filter((m) => m.round === 'Quarter-final')).toHaveLength(4)
    expect(ms).toHaveLength(7)
  })
})
