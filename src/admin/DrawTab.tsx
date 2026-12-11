import { DndContext, DragOverlay, PointerSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { AlertTriangle, Dices, Hammer, Lock, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import type { Sport } from '../lib/types'
import { sportColor } from '../lib/types'
import { drawSlots, roundsOf, shortId } from '../lib/bracket'
import { drawHealth, placeInSlot, randomDraw, rebuildBracket } from '../lib/edits'
import { Avatar } from '../components/brand'
import { useAdmin } from './Admin'
import { Btn, useAdminUi } from './ui'

function TeamToken({ sport, teamId, slot }: { sport: Sport; teamId: string; slot: string }) {
  const { draft } = useAdmin()
  const team = sport.teams.find((t) => t.id === teamId)
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `d|${slot}|${teamId}`, disabled: !team })
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={`flex touch-none items-center gap-2 rounded-xl px-2 py-1.5 ${team ? 'cursor-grab bg-white/8 ring-1 ring-white/12 hover:bg-white/14' : 'bg-live/15 ring-1 ring-live/40'} ${isDragging ? 'opacity-30' : ''}`}>
      {team ? (
        <>
          <span className="flex -space-x-1.5">{team.players.slice(0, 3).map((p) => <Avatar key={p} name={p} photo={draft.players[p]?.photo} size={22} color={sportColor(sport.id)} ring={false} />)}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-bold"><span className="text-brand">{team.name}</span>{sport.teamType === 'doubles' && <span className="ml-1 font-medium text-soft">{team.players.map((p) => p.split(' ')[0]).join(' & ')}</span>}</span>
          {team.locked && <Lock className="h-3.5 w-3.5 text-brand" />}
        </>
      ) : <span className="text-sm text-[#ff9aa4]">Deleted team {teamId}</span>}
    </div>
  )
}

function Slot({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `slot|${id}` })
  return <div ref={setNodeRef} className={`rounded-xl transition ${isOver ? 'ring-2 ring-brand' : ''}`}>{children}</div>
}

export function DrawTab() {
  const { draft, base, update, sportId } = useAdmin()
  const { confirm, toast } = useAdminUi()
  const sport = draft.sports.find((s) => s.id === sportId)!
  const slots = drawSlots(sport)
  const health = drawHealth(sport)
  const rounds = roundsOf(sport)
  const first = rounds[0]
  const [active, setActive] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }))
  const hasResults = sport.matches.some((m) => m.winner)

  const guard = async () => !hasResults || (await confirm('Results will be cleared', `Changing the draw clears every ${sport.name} result already entered.`, 'Continue', true))

  const onEnd = async (e: DragEndEvent) => {
    setActive(null)
    if (!e.over) return
    const [, slotFromA, slotFromB, teamId] = String(e.active.id).split('|')
    const to = String(e.over.id).replace(/^slot\|/, '')
    if (`${slotFromA}|${slotFromB}` === to) return
    if (!(await guard())) return
    update((s) => placeInSlot(s, sportId, to, teamId))
  }

  // group slots by the match they belong to
  const byMatch = new Map<string, typeof slots>()
  for (const s of slots) {
    if (!byMatch.has(s.matchId)) byMatch.set(s.matchId, [])
    byMatch.get(s.matchId)!.push(s)
  }
  const activeTeam = active?.split('|')[3]

  return (
    <div className="space-y-4">
      <div className="glass flex flex-wrap items-center gap-2 rounded-2xl p-3">
        <div className="mr-auto">
          <div className="font-head text-sm font-extrabold">Draw · who plays whom first</div>
          <div className="text-xs text-soft">Drag a team onto another slot to swap them. Teams that start after {first} have a bye.</div>
        </div>
        <Btn onClick={async () => { if (await guard()) { update((s) => randomDraw(s, sportId)); toast('New random draw (locked teams kept)') } }}><Dices className="h-4 w-4" /> Random draw (keep locked pairings)</Btn>
        <Btn onClick={async () => {
          const b = base.sports.find((s) => s.id === sportId)
          if (b && (await confirm('Reset the draw?', 'Puts the draw back to the last published version.', 'Reset'))) update((s) => ({ ...s, sports: s.sports.map((x) => (x.id === sportId ? { ...x, matches: b.matches } : x)) }))
        }}><RotateCcw className="h-4 w-4" /> Reset</Btn>
        <Btn kind={health.sizeMismatch || health.orphanSlots.length ? 'primary' : 'ghost'} onClick={async () => {
          if (await confirm(`Rebuild ${sport.name} bracket?`, <>Makes a new knockout bracket for the {sport.teams.length} current teams (byes where needed) and clears all {sport.name} results. Then go to Schedule and press <b className="text-white">Recalculate times</b>.</>, 'Rebuild', true)) {
            update((s) => rebuildBracket(s, sportId, false)); toast('Bracket rebuilt: now recalculate times')
          }
        }}><Hammer className="h-4 w-4" /> Rebuild bracket</Btn>
      </div>

      {(health.unplaced.length > 0 || health.orphanSlots.length > 0) && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-100 ring-1 ring-amber-400/30">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            {health.unplaced.length > 0 && <div>Not in the bracket: {health.unplaced.join(', ')}. Drag them onto a slot, or rebuild the bracket.</div>}
            {health.orphanSlots.length > 0 && <div>{health.orphanSlots.length} slot{health.orphanSlots.length > 1 ? 's' : ''} point at deleted teams.</div>}
          </div>
        </div>
      )}

      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={(e) => setActive(String(e.active.id))} onDragEnd={onEnd} onDragCancel={() => setActive(null)}>
        {health.unplaced.length > 0 && (
          <div className="glass rounded-2xl p-3">
            <div className="mb-2 font-head text-xs font-extrabold uppercase tracking-wider text-soft">Teams waiting for a slot</div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {health.unplaced.map((id) => <TeamToken key={id} sport={sport} teamId={id} slot="none|none" />)}
            </div>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rounds.map((r) => {
            const ms = sport.matches.filter((m) => m.round === r && byMatch.has(m.id))
            if (!ms.length) return null
            return (
              <div key={r} className="glass rounded-2xl p-3">
                <div className="mb-2 flex items-center gap-2 font-head text-xs font-extrabold uppercase tracking-[0.2em] text-brand">
                  {r} {r !== first && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] tracking-normal text-soft">byes</span>}
                </div>
                <div className="space-y-2">
                  {ms.map((m) => (
                    <div key={m.id} className="rounded-xl bg-white/[0.03] p-2 ring-1 ring-white/8">
                      <div className="mb-1 text-[11px] font-semibold text-soft">{shortId(m.id)} · {[m.sideA, m.sideB].map((s) => (s?.type === 'winnerOf' ? `winner ${shortId(s.ref)}` : 'team')).join(' vs ')}</div>
                      <div className="space-y-1.5">
                        {byMatch.get(m.id)!.map((s) => (
                          <Slot key={s.side} id={`${s.matchId}|${s.side}`}>
                            <TeamToken sport={sport} teamId={s.teamId} slot={`${s.matchId}|${s.side}`} />
                          </Slot>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <DragOverlay>{activeTeam ? <div className="rounded-xl bg-brand px-3 py-2 font-head text-sm font-extrabold text-ground shadow-2xl">{sport.teams.find((t) => t.id === activeTeam)?.name ?? activeTeam}</div> : null}</DragOverlay>
      </DndContext>
    </div>
  )
}
