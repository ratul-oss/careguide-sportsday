import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, pointerWithin, useDraggable, type CollisionDetection, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertTriangle, GripVertical, ListOrdered, Megaphone, Users, Lock, LockOpen, Plus, Search, Shuffle, Trash2, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import { motion } from 'framer-motion'
import type { Sport, Team } from '../lib/types'
import { sportColor } from '../lib/types'
import { addPlayer, addTeam, deleteTeam, movePlayer, poolOf, reorderTeams, setPlayerSports, shuffleUnlocked, updateTeam } from '../lib/edits'
import { drawHealth, updateSport } from '../lib/edits'
import { Avatar } from '../components/brand'
import { useAdmin } from './Admin'
import { Btn, inputCls, useAdminUi } from './ui'

function PlayerChip({ name, from, sportColor: c }: { name: string; from: string; sportColor: string }) {
  const { draft } = useAdmin()
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `p|${from}|${name}`, data: { name, from } })
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={`flex cursor-grab touch-none items-center gap-2 rounded-full bg-white/8 py-1 pl-1 pr-3 text-sm ring-1 ring-white/12 transition hover:bg-white/14 active:cursor-grabbing ${isDragging ? 'opacity-30' : ''}`}>
      <Avatar name={name} photo={draft.players[name]?.photo} size={26} color={c} ring={false} />
      <span className="truncate font-semibold">{name}</span>
    </div>
  )
}

function Drop({ id, children, className = '' }: { id: string; children: React.ReactNode; className?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return <div ref={setNodeRef} className={`${className} transition ${isOver ? 'ring-2 ring-brand bg-brand/10' : ''}`}>{children}</div>
}

function TeamColumn({ sport, team }: { sport: Sport; team: Team }) {
  const { update, sportId } = useAdmin()
  const { confirm } = useAdminUi()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `t|${team.id}` })
  const [name, setName] = useState(team.name)
  const n = team.players.length
  const warn = n < 2 ? `Only ${n} player${n === 1 ? '' : 's'}` : sport.teamType === 'doubles' && n > 3 ? `${n} players (max 3)` : null
  const c = sportColor(sport.id)
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`${isDragging ? 'z-10 opacity-70' : ''}`}>
      <Drop id={`team|${team.id}`} className={`glass rounded-2xl p-3 ${team.locked ? 'ring-1 ring-brand/50' : ''}`}>
        <div className="mb-2 flex items-center gap-1.5">
          <button {...listeners} {...attributes} className="cursor-grab touch-none rounded p-1 text-soft hover:bg-white/10" aria-label="Reorder team"><GripVertical className="h-4 w-4" /></button>
          <span className="grid h-7 min-w-9 place-items-center rounded-lg bg-brand px-1.5 font-display text-sm text-ground">{team.id.split('-').pop()}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== team.name && update((s) => updateTeam(s, sportId, team.id, { name: name.trim() }))} className="min-w-0 flex-1 rounded-lg bg-transparent px-1.5 py-1 font-head text-sm font-extrabold outline-none hover:bg-white/5 focus:bg-white/8 focus:ring-1 focus:ring-brand" aria-label="Team name" />
          <button title={team.locked ? 'Locked: auto tools leave this team alone' : 'Lock team'} onClick={() => update((s) => updateTeam(s, sportId, team.id, { locked: !team.locked }))} className={`rounded-lg p-1.5 ${team.locked ? 'text-brand' : 'text-soft hover:text-white'}`}>
            {team.locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          </button>
          <button title="Delete team" onClick={async () => { if (await confirm(`Delete ${team.name}?`, 'Its players go back to the pool. If the team is in the bracket, rebuild the draw afterwards.', 'Delete', true)) update((s) => deleteTeam(s, sportId, team.id)) }} className="rounded-lg p-1.5 text-soft hover:text-live">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        <div className="flex min-h-[44px] flex-col gap-1.5">
          {team.players.map((p) => <PlayerChip key={p} name={p} from={team.id} sportColor={c} />)}
          {!team.players.length && <div className="rounded-xl border border-dashed border-white/15 py-3 text-center text-xs text-soft">Drop players here</div>}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {sport.teamType === 'doubles' && n === 3 && <span className="rounded-full bg-brand/20 px-2 py-0.5 font-bold text-brand-soft">Rotating trio</span>}
          {warn && <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 font-bold text-amber-200"><AlertTriangle className="h-3 w-3" />{warn}</span>}
        </div>
      </Drop>
    </div>
  )
}

const collide: CollisionDetection = (args) => {
  if (String(args.active.id).startsWith('p|')) {
    const hits = pointerWithin(args)
    // prefer the team drop zone over the sortable wrapper
    const zone = hits.find((h) => String(h.id).startsWith('team|') || h.id === 'pool')
    if (zone) return [zone]
    if (hits.length) return hits
  }
  return closestCenter(args)
}

export function TeamsTab() {
  const { draft, update, sportId } = useAdmin()
  const { toast, confirm } = useAdminUi()
  const sport = draft.sports.find((s) => s.id === sportId)!
  const pool = poolOf(draft, sportId)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  )
  const others = Object.keys(draft.players).filter((n) => !draft.players[n].sports?.includes(sportId)).sort()
  const health = drawHealth(sport)
  const c = sportColor(sport.id)

  const onStart = (e: DragStartEvent) => setActive(String(e.active.id))
  const onEnd = (e: DragEndEvent) => {
    setActive(null)
    const a = String(e.active.id)
    const o = e.over ? String(e.over.id) : null
    if (!o) return
    if (a.startsWith('t|') && o.startsWith('t|')) {
      const ids = sport.teams.map((t) => t.id)
      const from = ids.indexOf(a.slice(2))
      const to = ids.indexOf(o.slice(2))
      if (from >= 0 && to >= 0 && from !== to) update((s) => reorderTeams(s, sportId, arrayMove(ids, from, to)))
      return
    }
    if (!a.startsWith('p|')) return
    const [, from, name] = a.split('|')
    let target: string | null | undefined
    if (o === 'pool') target = null
    else if (o.startsWith('team|')) target = o.slice(5)
    else if (o.startsWith('t|')) target = o.slice(2)
    if (target === undefined || target === from || (target === null && from === 'pool')) return
    const tt = sport.teams.find((t) => t.id === target)
    if (tt && sport.teamType === 'doubles' && tt.players.length >= 3) toast(`${tt.name} now has more than 3 players`, 'err')
    update((s) => movePlayer(s, sportId, name, target ?? null))
  }

  const activeName = active?.startsWith('p|') ? active.split('|')[2] : null

  return (
    <DndContext sensors={sensors} collisionDetection={collide} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setActive(null)}>
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* pool */}
        <div className="space-y-3">
          <Drop id="pool" className="glass rounded-2xl p-3 lg:sticky lg:top-[180px]">
            <div className="mb-2 flex items-center justify-between">
              <div className="font-head text-sm font-extrabold">Unassigned pool</div>
              <span className="rounded-full bg-white/10 px-2 text-xs font-bold">{pool.length}</span>
            </div>
            <p className="mb-2 text-xs text-soft">Signed up for {sport.name} but not in a team. Drag a player out of a team and drop here to remove them from it.</p>
            <label className="mb-2 flex items-center gap-2 rounded-xl bg-white/5 px-2.5 py-1.5 ring-1 ring-white/10">
              <Search className="h-3.5 w-3.5 text-soft" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" className="w-full bg-transparent text-sm outline-none" />
            </label>
            <div className="flex max-h-[40vh] flex-col gap-1.5 overflow-y-auto pr-1 thin-scroll">
              {pool.filter((p) => p.toLowerCase().includes(q.toLowerCase())).map((p) => (
                <div key={p} className="group flex items-center gap-1">
                  <div className="min-w-0 flex-1"><PlayerChip name={p} from="pool" sportColor={c} /></div>
                  <button title={`Remove ${p} from ${sport.name}`} onClick={() => update((s) => setPlayerSports(s, p, (s.players[p].sports ?? []).filter((x) => x !== sportId)))} className="rounded p-1 text-soft opacity-0 hover:text-live group-hover:opacity-100"><X className="h-3.5 w-3.5" /></button>
                </div>
              ))}
              {!pool.length && <div className="rounded-xl border border-dashed border-white/15 py-4 text-center text-xs text-soft">Everyone is in a team</div>}
            </div>
            <form className="mt-3 space-y-2 border-t border-white/10 pt-3" onSubmit={(e) => { e.preventDefault(); if (!adding.trim()) return; update((s) => addPlayer(s, adding, [sportId])); toast(`${adding.trim()} added to ${sport.name}`); setAdding('') }}>
              <div className="font-head text-xs font-bold uppercase tracking-wider text-soft">Add to {sport.name}</div>
              <input list="all-players" value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="New or existing player name" className={inputCls} />
              <datalist id="all-players">{others.map((n) => <option key={n} value={n} />)}</datalist>
              <Btn type="submit" kind="ghost" className="w-full"><UserPlus className="h-4 w-4" /> Add player</Btn>
            </form>
          </Drop>
        </div>

        {/* teams */}
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="font-head text-sm font-extrabold">{sport.teams.length} {sport.teamType === 'doubles' ? 'doubles teams' : 'squads'}</div>
            <span className="text-xs text-soft">{sport.teamType === 'doubles' ? '2 players, 3 allowed as a rotating trio' : 'any size'}</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <Btn kind={sport.sequential ? 'primary' : 'ghost'} onClick={() => { update((s) => updateSport(s, sportId, { sequential: !sport.sequential })); toast(sport.sequential ? `${sport.name} shows clock times again after you publish` : `${sport.name} will be played in order (Match 1, 2, 3 …) without times after you publish`) }} title="Hide clock times: matches are played one after another in fixture order">
                <ListOrdered className="h-4 w-4" /> {sport.sequential ? 'Played in order (on)' : 'Play in order, no times'}
              </Btn>
              <Btn kind={sport.open ? 'primary' : 'ghost'} onClick={() => { update((s) => updateSport(s, sportId, { open: !sport.open })); toast(sport.open ? `${sport.name} goes back to teams and knockout after you publish` : `${sport.name} will show "Open for all" after you publish`) }} title="No teams or knockout: the public site says anyone can come and play">
                <Users className="h-4 w-4" /> {sport.open ? 'Open for all (on)' : 'Make open for all'}
              </Btn>
              <Btn kind={sport.tba ? 'primary' : 'ghost'} onClick={() => { update((s) => updateSport(s, sportId, { tba: !sport.tba })); toast(sport.tba ? `${sport.name} teams will be shown after you publish` : `${sport.name} will show "To be announced" after you publish`) }} title="Hide this sport's team names and players on the public site until they are decided">
                <Megaphone className="h-4 w-4" /> {sport.tba ? 'Teams: To be announced (on)' : 'Mark teams To be announced'}
              </Btn>
              <Btn onClick={() => update((s) => addTeam(s, sportId))}><Plus className="h-4 w-4" /> Add team</Btn>
              <Btn onClick={async () => { if (await confirm('Shuffle unlocked players?', 'Players in unlocked teams and the pool are paired again at random. Locked teams stay exactly as they are.', 'Shuffle')) { update((s) => shuffleUnlocked(s, sportId)); toast('Shuffled') } }}>
                <Shuffle className="h-4 w-4" /> Shuffle unlocked players
              </Btn>
            </div>
          </div>
          {(health.unplaced.length > 0 || health.orphanSlots.length > 0) && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-3 flex items-center gap-2 rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-100 ring-1 ring-amber-400/30">
              <AlertTriangle className="h-4 w-4 shrink-0" /> The bracket no longer matches the team list. Open the Draw tab to place new teams or rebuild the bracket.
            </motion.div>
          )}
          <SortableContext items={sport.teams.map((t) => `t|${t.id}`)} strategy={rectSortingStrategy}>
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {sport.teams.map((t) => <TeamColumn key={t.id + t.name} sport={sport} team={t} />)}
            </div>
          </SortableContext>
        </div>
      </div>
      <DragOverlay>
        {activeName ? (
          <div className="flex items-center gap-2 rounded-full bg-brand py-1 pl-1 pr-3 text-sm font-bold text-ground shadow-2xl">
            <Avatar name={activeName} photo={draft.players[activeName]?.photo} size={26} ring={false} /> {activeName}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
