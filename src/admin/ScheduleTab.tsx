import { DndContext, PointerSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { AlertTriangle, ArrowRight, Calculator, Minus, Pin, PinOff, Plus, Send, X } from 'lucide-react'
import { useState } from 'react'
import type { AppState, Match, Sport } from '../lib/types'
import { sportColor } from '../lib/types'
import { sideLabel, shortId } from '../lib/bracket'
import { fmt12, fromMin, toMin } from '../lib/time'
import { applySchedule, diffSchedules, schedule, type ScheduleDiff } from '../lib/scheduler'
import { moveMatch, updateSport } from '../lib/edits'
import { useAdmin } from './Admin'
import { Btn, Field, Modal, inputCls, useAdminUi } from './ui'

function MatchTile({ sport, m, flagged }: { sport: Sport; m: Match; flagged: boolean }) {
  const { update } = useAdmin()
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `m|${m.id}` })
  const a = sideLabel(sport, m.sideA)
  const b = sideLabel(sport, m.sideB)
  const shift = (d: number) => update((s) => moveMatch(s, sport.id, m.id, { start: fromMin(Math.max(0, toMin(m.start) + d)) }))
  return (
    <div ref={setNodeRef} className={`rounded-xl bg-white/[0.06] p-2 ring-1 ${flagged ? 'ring-live/70' : m.pinned ? 'ring-brand/60' : 'ring-white/10'} ${isDragging ? 'opacity-30' : ''}`}>
      <div className="flex items-center gap-2">
        <button {...listeners} {...attributes} className="touch-none cursor-grab font-display text-lg leading-none" title="Drag to another court">{fmt12(m.start).replace(' ', ' ')}</button>
        <span className="truncate text-[11px] font-semibold text-soft">{shortId(m.id)}</span>
        <button onClick={() => update((s) => moveMatch(s, sport.id, m.id, { pinned: !m.pinned }))} className={`ml-auto rounded p-1 ${m.pinned ? 'text-brand' : 'text-soft hover:text-white'}`} title={m.pinned ? 'Pinned: the scheduler keeps it here' : 'Pin this slot'}>
          {m.pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
        </button>
      </div>
      <div className="mt-1 truncate text-xs">{a.team?.name ?? a.label} <span className="text-brand">vs</span> {b.team?.name ?? b.label}</div>
      <div className="mt-1.5 flex items-center gap-1">
        <button onClick={() => shift(-3)} className="rounded bg-white/8 p-1 hover:bg-white/15" aria-label="3 minutes earlier"><Minus className="h-3 w-3" /></button>
        <input type="time" value={m.start} step={60} onChange={(e) => e.target.value && update((s) => moveMatch(s, sport.id, m.id, { start: e.target.value }))} className="min-w-0 flex-1 rounded bg-white/8 px-1 py-0.5 text-xs outline-none" aria-label="Start time" />
        <button onClick={() => shift(3)} className="rounded bg-white/8 p-1 hover:bg-white/15" aria-label="3 minutes later"><Plus className="h-3 w-3" /></button>
      </div>
    </div>
  )
}

function CourtCol({ court, children }: { court: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `c|${court}` })
  return (
    <div ref={setNodeRef} className={`glass min-w-[200px] flex-1 rounded-2xl p-2.5 transition ${isOver ? 'ring-2 ring-brand' : ''}`}>
      <div className="mb-2 font-head text-xs font-extrabold uppercase tracking-[0.2em] text-brand">{court}</div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

export function ScheduleTab() {
  const { draft, update, sportId, issues, doPublish } = useAdmin()
  const { toast } = useAdminUi()
  const sport = draft.sports.find((s) => s.id === sportId)!
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<{ next: AppState; diff: ScheduleDiff[]; finish: number; unplaced: string[] } | null>(null)
  const [newCourt, setNewCourt] = useState('')
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }))
  const flagged = new Set(issues.flatMap((i) => i.matchIds))
  const closing = toMin(draft.event.closing)

  const recalc = () => {
    setRunning(true)
    setTimeout(() => {
      const res = schedule(draft, 400)
      const next = applySchedule(draft, res)
      setResult({ next, diff: diffSchedules(draft, next), finish: res.finish, unplaced: res.unplaced })
      setRunning(false)
    }, 30)
  }

  const onEnd = (e: DragEndEvent) => {
    if (!e.over) return
    const id = String(e.active.id).slice(2)
    const court = String(e.over.id).slice(2)
    const m = sport.matches.find((x) => x.id === id)
    if (m && m.court !== court) update((s) => moveMatch(s, sportId, id, { court }))
  }

  const currentFinish = Math.max(...draft.sports.flatMap((s) => s.matches.map((m) => toMin(m.end))))
  const sorted = [...sport.matches].sort((a, b) => toMin(a.start) - toMin(b.start))

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="glass rounded-2xl p-4">
          <div className="mb-3 font-head text-sm font-extrabold">{sport.name} settings</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Match minutes">
              <input type="number" min={3} max={90} value={sport.matchMinutes} onChange={(e) => update((s) => updateSport(s, sportId, { matchMinutes: Math.max(3, Number(e.target.value) || 3) }))} className={inputCls} />
            </Field>
            <Field label="Format text">
              <input value={sport.format} onChange={(e) => update((s) => updateSport(s, sportId, { format: e.target.value }))} className={inputCls} />
            </Field>
          </div>
          <div className="mt-3">
            <span className="mb-1 block font-head text-[11px] font-bold uppercase tracking-wider text-soft">Courts / tables</span>
            <div className="flex flex-wrap gap-2">
              {sport.courts.map((c) => (
                <span key={c} className="inline-flex items-center gap-1 rounded-full bg-white/8 py-1 pl-3 pr-1 text-sm ring-1 ring-white/12">
                  {c}
                  <button disabled={sport.courts.length <= 1} onClick={() => update((s) => updateSport(s, sportId, { courts: sport.courts.filter((x) => x !== c) }))} className="rounded-full p-1 text-soft hover:text-live disabled:opacity-30" aria-label={`Remove ${c}`}><X className="h-3 w-3" /></button>
                </span>
              ))}
              <form onSubmit={(e) => { e.preventDefault(); const n = newCourt.trim(); if (n && !sport.courts.includes(n)) update((s) => updateSport(s, sportId, { courts: [...sport.courts, n] })); setNewCourt('') }} className="flex gap-1">
                <input value={newCourt} onChange={(e) => setNewCourt(e.target.value)} placeholder="Add court" className={`${inputCls} w-32 py-1`} />
              </form>
            </div>
          </div>
        </div>
        <div className="glass-strong relative overflow-hidden rounded-2xl p-4">
          <div className="beam opacity-40" />
          <div className="relative">
            <div className="font-head text-sm font-extrabold">Scheduler</div>
            <p className="mt-1 text-sm text-soft">Gives every match a court and time between {fmt12(draft.event.firstMatch)} and {fmt12(draft.event.closing)} so nobody plays two matches at once, with at least {draft.event.minGapMinutes} min between games. Pinned matches and finished matches stay where they are. Runs 400 tries across all sports and keeps the earliest finish.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Btn kind="primary" onClick={recalc} disabled={running}><Calculator className="h-4 w-4" /> {running ? 'Calculating…' : 'Recalculate times'}</Btn>
              <span className="text-sm text-soft">Current finish: <b className={currentFinish > closing ? 'text-live' : 'text-white'}>{fmt12(fromMin(currentFinish))}</b></span>
            </div>
          </div>
        </div>
      </div>

      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragEnd={onEnd}>
        <div className="flex gap-3 overflow-x-auto pb-2 thin-scroll">
          {sport.courts.map((c) => (
            <CourtCol key={c} court={c}>
              {sorted.filter((m) => m.court === c).map((m) => <MatchTile key={m.id} sport={sport} m={m} flagged={flagged.has(m.id)} />)}
            </CourtCol>
          ))}
          {sorted.some((m) => !sport.courts.includes(m.court)) && (
            <CourtCol court="Unknown court">
              {sorted.filter((m) => !sport.courts.includes(m.court)).map((m) => <MatchTile key={m.id} sport={sport} m={m} flagged />)}
            </CourtCol>
          )}
        </div>
      </DndContext>

      <Modal open={!!result} onClose={() => setResult(null)} title="New schedule" wide>
        {result && (
          <div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10"><div className="text-xs text-soft">Matches moved</div><div className="font-display text-3xl">{result.diff.length}</div></div>
              <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10"><div className="text-xs text-soft">Finish time</div><div className={`font-display text-3xl ${result.finish > closing ? 'text-live' : ''}`}>{fmt12(fromMin(result.finish))}</div></div>
              <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10"><div className="text-xs text-soft">Before</div><div className="font-display text-3xl text-soft">{fmt12(fromMin(currentFinish))}</div></div>
            </div>
            {result.finish > closing && (
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-live/15 px-3 py-2 text-sm text-[#ffb3ba] ring-1 ring-live/40">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> This finishes after prize-giving at {fmt12(draft.event.closing)}. Try shorter match minutes or add a court.
              </div>
            )}
            {result.unplaced.length > 0 && <div className="mt-3 rounded-xl bg-live/15 px-3 py-2 text-sm ring-1 ring-live/40">Could not place: {result.unplaced.join(', ')}</div>}
            <ul className="mt-4 max-h-[45vh] space-y-1 overflow-y-auto pr-1 thin-scroll">
              {result.diff.map((d) => (
                <li key={d.matchId} className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-1.5 text-sm">
                  <span className="h-2 w-2 rounded-full" style={{ background: sportColor(d.sportId) }} />
                  <span className="w-24 truncate font-bold">{d.matchId}</span>
                  <span className="text-soft">{fmt12(d.from.start)} {d.from.court !== d.to.court && `· ${d.from.court}`}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-brand" />
                  <span>{fmt12(d.to.start)} {d.from.court !== d.to.court && `· ${d.to.court}`}</span>
                  <span className={`ml-auto font-head text-xs font-bold ${d.delta < 0 ? 'text-emerald-300' : d.delta > 0 ? 'text-amber-300' : 'text-soft'}`}>{d.delta > 0 ? '+' : ''}{d.delta} min</span>
                </li>
              ))}
              {!result.diff.length && <li className="text-sm text-soft">Nothing moves: the current times are already the best found.</li>}
            </ul>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Btn onClick={() => setResult(null)}>Cancel</Btn>
              <Btn onClick={() => { update(() => result.next); setResult(null); toast('New times are in your draft') }}>Put in draft</Btn>
              <Btn kind="primary" onClick={async () => { const n = result.next; update(() => n); setResult(null); await doPublish('recalculated times', n) }}><Send className="h-4 w-4" /> Publish</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
