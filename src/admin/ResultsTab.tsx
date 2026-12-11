import { CheckCircle2, Eraser, Radio, Trophy } from 'lucide-react'
import { useState } from 'react'
import type { Match, Sport } from '../lib/types'
import { sportColor } from '../lib/types'
import { applyResult, downstreamDecided, sideLabel, shortId, roundLabel } from '../lib/bracket'
import { fmt12 } from '../lib/time'
import { setResultLive } from '../lib/store'
import { matchStatus, useLive } from '../lib/live'
import { Avatar } from '../components/brand'
import { StatusBadge } from '../components/match'
import { useAdmin } from './Admin'
import { Btn, inputCls, useAdminUi } from './ui'

function ResultRow({ sport, m }: { sport: Sport; m: Match }) {
  const { user, live, patchBoth } = useAdmin()
  const { clock } = useLive()
  const { confirm, toast } = useAdminUi()
  const [winner, setWinner] = useState<'A' | 'B' | null>(m.winner)
  const [score, setScore] = useState(m.score ?? '')
  const [busy, setBusy] = useState(false)
  const a = sideLabel(sport, m.sideA)
  const b = sideLabel(sport, m.sideB)
  const ready = !!a.teamId && !!b.teamId
  const changed = winner !== m.winner || (score || null) !== (m.score || null)
  const c = sportColor(sport.id)

  const save = async (w: 'A' | 'B' | null, sc: string | null) => {
    if (w !== m.winner) {
      const down = downstreamDecided(sport, m.id)
      if (down.length && !(await confirm('Undo later results?', <>Changing this result also clears <b className="text-white">{down.length}</b> later result{down.length > 1 ? 's' : ''}: {down.map((d) => shortId(d.id)).join(', ')}.</>, 'Change result', true))) return
    }
    setBusy(true)
    try {
      await setResultLive(sport.id, m.id, w, sc, user.email, live)
      patchBoth((s) => ({ ...s, sports: s.sports.map((x) => (x.id === sport.id ? applyResult(x, m.id, w, sc) : x)) }))
      toast(w ? `Saved: ${(w === 'A' ? a : b).label} wins` : 'Result cleared')
    } catch (e) { toast('Could not save: ' + (e as Error).message, 'err') } finally { setBusy(false) }
  }

  const side = (s: 'A' | 'B') => {
    const l = s === 'A' ? a : b
    const on = winner === s
    return (
      <button disabled={!ready} onClick={() => setWinner(on ? null : s)} className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2 text-left ring-1 transition ${on ? 'bg-brand/20 ring-brand' : 'bg-white/5 ring-white/10 hover:bg-white/10'} disabled:opacity-50`}>
        {l.team ? <span className="flex -space-x-1.5">{l.team.players.slice(0, 2).map((p) => <Avatar key={p} name={p} photo={live.players[p]?.photo} size={24} color={c} ring={false} />)}</span> : null}
        <span className="min-w-0 flex-1 truncate font-head text-sm font-bold">{l.team ? <><span className="text-brand">{l.team.name}</span>{sport.teamType === 'doubles' && <span className="ml-1 font-medium text-soft">{l.team.players.map((p) => p.split(' ')[0]).join(' & ')}</span>}</> : <span className="text-soft">{l.label}</span>}</span>
        {on && <Trophy className="h-4 w-4 text-brand" />}
      </button>
    )
  }

  return (
    <div className={`glass rounded-2xl p-3 ${matchStatus(m, clock) === 'live' ? 'ring-1 ring-live/60' : ''}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-soft">
        <span className="font-head font-bold text-white">{shortId(m.id)}</span> · {roundLabel(m)}{sport.sequential ? '' : ` · ${m.court} · ${fmt12(m.start)}`}
        <span className="ml-auto"><StatusBadge status={matchStatus(m, clock)} compact /></span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {side('A')}
        <span className="hidden font-display text-brand sm:block">VS</span>
        {side('B')}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input value={score} onChange={(e) => setScore(e.target.value)} placeholder={sport.id === 'BD' ? 'Score e.g. 15–11' : sport.id === 'TT' ? 'Games e.g. 2–1' : 'Score'} className={`${inputCls} max-w-[200px]`} disabled={!ready} aria-label="Score" />
        <Btn kind="primary" disabled={!ready || !winner || !changed || busy} onClick={() => save(winner, score.trim() || null)}><CheckCircle2 className="h-4 w-4" /> Save result</Btn>
        {m.winner && <Btn kind="danger" disabled={busy} onClick={() => { setWinner(null); setScore(''); save(null, null) }}><Eraser className="h-4 w-4" /> Clear</Btn>}
        {!ready && <span className="text-xs text-soft">Waiting for earlier results</span>}
      </div>
    </div>
  )
}

export function ResultsTab() {
  const { live, sportId } = useAdmin()
  // results always work on the LIVE bracket
  const sport = live.sports.find((s) => s.id === sportId)!
  const ms = [...sport.matches].sort((a, b) => (sport.sequential ? (a.no ?? 0) - (b.no ?? 0) : 0) || a.start.localeCompare(b.start))
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100 ring-1 ring-emerald-400/30">
        <Radio className="h-4 w-4" /> Results go live straight away (no Publish needed). The winner moves into the next round automatically.
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        {ms.map((m) => <ResultRow key={m.id + (m.winner ?? '') + (m.score ?? '')} sport={sport} m={m} />)}
      </div>
    </div>
  )
}
