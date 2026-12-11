import { describe, expect, it } from 'vitest'
import type { Sport } from '../types'
import { applyResult, childrenOf, feedersOf, resolveTeam, sideLabel } from '../bracket'

const m = (id: string, round: string, a: Sport['matches'][0]['sideA'], b: Sport['matches'][0]['sideB']) =>
  ({ id, round, sideA: a, sideB: b, court: 'Pitch', start: '06:10', end: '06:25', winner: null, score: null })

const sport: Sport = {
  id: 'FS', name: 'Futsal', venue: 'Pitch', format: '', teamType: 'squad', matchMinutes: 15, courts: ['Pitch'],
  teams: [1, 2, 3, 4].map((n) => ({ id: `FS-${n}`, name: `T${n}`, players: [`p${n}`] })),
  matches: [
    m('FS SF-1', 'Semi-final', { type: 'team', ref: 'FS-1' }, { type: 'team', ref: 'FS-2' }),
    m('FS SF-2', 'Semi-final', { type: 'team', ref: 'FS-3' }, { type: 'team', ref: 'FS-4' }),
    m('FS 3rd', '3rd place', { type: 'loserOf', ref: 'FS SF-1' }, { type: 'loserOf', ref: 'FS SF-2' }),
    m('FS Final', 'Final', { type: 'winnerOf', ref: 'FS SF-1' }, { type: 'winnerOf', ref: 'FS SF-2' }),
  ],
}

describe('3rd-place match', () => {
  it('takes the semi-final losers', () => {
    const third = () => x.matches.find((q) => q.id === 'FS 3rd')!
    let x = sport
    expect(sideLabel(x, third().sideA).label).toBe('Loser SF-1')
    x = applyResult(x, 'FS SF-1', 'A', '2-1')
    x = applyResult(x, 'FS SF-2', 'B', '0-3')
    expect(resolveTeam(x, third().sideA)).toBe('FS-2')
    expect(resolveTeam(x, third().sideB)).toBe('FS-3')
    expect(feedersOf(x, third()).map((q) => q.id).sort()).toEqual(['FS SF-1', 'FS SF-2'])
    expect(childrenOf(x, 'FS SF-1').map((q) => q.id).sort()).toEqual(['FS 3rd', 'FS Final'])
    x = applyResult(x, 'FS 3rd', 'A', '1-0')
    x = applyResult(x, 'FS SF-1', 'B', '1-2') // changing the semi clears the 3rd-place result
    expect(x.matches.find((q) => q.id === 'FS 3rd')!.winner).toBeNull()
    expect(resolveTeam(x, third().sideA)).toBe('FS-1')
  })
})
