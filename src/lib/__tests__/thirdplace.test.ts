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

import { maskTba } from '../tba'
describe('played in order across sports', () => {
  it('a player on a court in one sport is not put on court in another', () => {
    const bd: Sport = { ...sport, id: 'BD', name: 'Badminton', order: 0, sequential: true, courts: ['C1'], teams: [{ id: 'B1', name: 'B1', players: ['p1'] }, { id: 'B2', name: 'B2', players: ['x'] }],
      matches: [{ ...sport.matches[0], id: 'BD M1', no: 1, sideA: { type: 'team', ref: 'B1' }, sideB: { type: 'team', ref: 'B2' } }] }
    const fs: Sport = { ...sport, order: 4, sequential: true, matches: sport.matches.map((m, i) => ({ ...m, no: i + 1 })) }
    const out = maskTba({ event: {} as never, players: {}, sports: [bd, fs] })
    const on = (id: string) => out.sports.find((s) => s.id === id)!.matches.filter((m) => m.onCourt).map((m) => m.id)
    expect(on('BD')).toEqual(['BD M1'])
    expect(on('FS')).toEqual(['FS SF-2']) // SF-1 waits: p1 is on the badminton court
    expect(out.sports.find((s) => s.id === 'FS')!.matches.find((m) => m.id === 'FS SF-1')!.waitFor).toBeUndefined() // court is busy with SF-2 anyway
  })
})
