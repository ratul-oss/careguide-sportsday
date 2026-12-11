import { Download, FileJson, Printer, RotateCcw, ShieldPlus, Trash2, Undo2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AppState } from '../lib/types'
import { removeAdmin, seedDatabase, setAdmin, undoPublish, watchAdmins, watchLog, type AdminEntry, type LogEntry } from '../lib/store'
import { seedState } from '../lib/seed'
import { firebaseEnabled } from '../lib/firebase'
import { useAdmin } from './Admin'
import { Btn, inputCls, useAdminUi } from './ui'

export function AdminsTab() {
  const { user } = useAdmin()
  const { confirm, toast } = useAdminUi()
  const [list, setList] = useState<AdminEntry[]>([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'owner'>('admin')
  useEffect(() => watchAdmins(setList), [])
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <form className="glass space-y-3 rounded-2xl p-4" onSubmit={async (e) => {
        e.preventDefault()
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return toast('Enter a valid email', 'err')
        try { await setAdmin(email, role, user.email); toast(`${email.trim()} can now sign in as ${role}`); setEmail('') } catch (err) { toast((err as Error).message, 'err') }
      }}>
        <div className="font-head text-sm font-extrabold">Give admin access</div>
        <p className="text-xs text-soft">The person signs in at #/admin with this Google account. Any admin can add or remove admins. Only an owner can create or remove another owner.</p>
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={inputCls} type="email" />
        <div className="flex gap-2">
          {(user.role === 'owner' ? (['admin', 'owner'] as const) : (['admin'] as const)).map((r) => <Btn key={r} kind={role === r ? 'ghost' : 'soft'} onClick={() => setRole(r)}>{r}</Btn>)}
          <Btn type="submit" kind="primary" className="ml-auto"><ShieldPlus className="h-4 w-4" /> Add</Btn>
        </div>
      </form>
      <div className="glass rounded-2xl p-2">
        {list.sort((a, b) => a.email.localeCompare(b.email)).map((a) => (
          <div key={a.email} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/5">
            <span className="min-w-0 flex-1 truncate font-semibold">{a.email}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${a.role === 'owner' ? 'bg-brand/25 text-brand-soft' : 'bg-white/10 text-soft'}`}>{a.role}</span>
            <button disabled={a.email === user.email || (a.role === 'owner' && user.role !== 'owner')} onClick={async () => { if (await confirm(`Remove ${a.email}?`, 'They will lose admin access straight away.', 'Remove', true)) { await removeAdmin(a.email, user.email); toast('Removed') } }} className="rounded-lg p-1.5 text-soft hover:text-live disabled:opacity-20" title={a.email === user.email ? 'You cannot remove yourself' : a.role === 'owner' && user.role !== 'owner' ? 'Only an owner can remove an owner' : 'Remove'}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {!list.length && <div className="p-4 text-sm text-soft">No admins listed.</div>}
      </div>
    </div>
  )
}

export function LogTab() {
  const { live, user } = useAdmin()
  const { confirm, toast } = useAdminUi()
  const [log, setLog] = useState<LogEntry[]>([])
  useEffect(() => watchLog(setLog), [])
  const lastPublish = log.find((l) => l.before && !l.undone && l.summary.startsWith('Published'))
  return (
    <div className="space-y-3">
      <div className="glass flex flex-wrap items-center gap-3 rounded-2xl p-3">
        <div className="mr-auto">
          <div className="font-head text-sm font-extrabold">Activity log</div>
          <div className="text-xs text-soft">Who changed what, and when.</div>
        </div>
        <Btn disabled={!lastPublish} onClick={async () => {
          if (!lastPublish) return
          if (await confirm('Undo last publish?', <>Puts the View back to how it was before: <b className="text-white">{lastPublish.summary}</b> ({new Date(lastPublish.at).toLocaleString()}). Results entered after it will also be rolled back.</>, 'Undo', true)) {
            try { await undoPublish(lastPublish, live, user.email); toast('Last publish undone') } catch (e) { toast((e as Error).message, 'err') }
          }
        }}><Undo2 className="h-4 w-4" /> Undo last publish</Btn>
      </div>
      <ol className="glass divide-y divide-white/8 rounded-2xl">
        {log.map((l) => (
          <li key={l.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 text-sm ${l.undone ? 'opacity-50 line-through' : ''}`}>
            <span className="w-40 shrink-0 text-xs text-soft">{new Date(l.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            <span className="min-w-0 flex-1">{l.summary}</span>
            <span className="text-xs text-soft">{l.by}</span>
          </li>
        ))}
        {!log.length && <li className="p-4 text-sm text-soft">Nothing yet.</li>}
      </ol>
    </div>
  )
}

function download(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** Accepts our export format or the original seed-data.json shape. */
function parseImport(json: unknown): AppState {
  const j = json as Partial<AppState> & { sports?: AppState['sports'] }
  if (!j || !j.event || !Array.isArray(j.sports)) throw new Error('This file is not a Sports Day export or seed-data.json')
  const players: AppState['players'] = { ...(j.players ?? {}) }
  for (const s of j.sports) {
    s.teams ??= []
    s.matches ??= []
    for (const t of s.teams)
      for (const p of t.players) {
        players[p] ??= { name: p, sports: [] }
        players[p].sports ??= []
        if (!players[p].sports!.includes(s.id)) players[p].sports!.push(s.id)
      }
  }
  return { event: j.event, sports: j.sports, players }
}

export function DataTab() {
  const { draft, live, user, replaceDraft } = useAdmin()
  const { confirm, toast } = useAdminUi()
  const file = useRef<HTMLInputElement>(null)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="glass space-y-3 rounded-2xl p-4">
        <div className="font-head text-sm font-extrabold">Export</div>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => download(`sportsday-live-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`, JSON.stringify(live, null, 1))}><Download className="h-4 w-4" /> Live state (JSON)</Btn>
          <Btn onClick={() => download('sportsday-draft.json', JSON.stringify(draft, null, 1))}><FileJson className="h-4 w-4" /> My draft (JSON)</Btn>
          <Link to="/print" className="inline-flex items-center gap-2 rounded-xl bg-white/8 px-3 py-2 font-head text-sm font-bold ring-1 ring-white/12 hover:bg-white/14"><Printer className="h-4 w-4" /> Export PDF (A4)</Link>
        </div>
        <p className="text-xs text-soft">Export PDF opens a print page with the order of play and every bracket. Choose "Save as PDF" in the print dialog.</p>
      </div>
      <div className="glass space-y-3 rounded-2xl p-4">
        <div className="font-head text-sm font-extrabold">Import</div>
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => file.current?.click()}><Upload className="h-4 w-4" /> Import JSON into draft</Btn>
          <Btn onClick={async () => { if (await confirm('Reset draft to seed-data.json?', 'Your draft becomes the original seed: teams, draw, times, no results. Nothing changes for viewers until you publish.', 'Reset draft', true)) { replaceDraft(seedState()); toast('Draft reset to seed-data.json') } }}><RotateCcw className="h-4 w-4" /> Reset draft to seed</Btn>
        </div>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try { replaceDraft(parseImport(JSON.parse(await f.text()))); toast('Imported into your draft. Review, then publish.') } catch (err) { toast((err as Error).message, 'err') }
        }} />
        {user.role === 'owner' && (
          <div className="border-t border-white/10 pt-3">
            <div className="font-head text-xs font-bold uppercase tracking-wider text-soft">Owner only</div>
            <Btn kind="danger" className="mt-2" onClick={async () => {
              if (await confirm('Seed the database?', <>Replaces <b className="text-white">all live data</b> {firebaseEnabled ? 'in Firestore' : 'in this browser'} with seed-data.json (and the staff photos). Use this once when setting up. Admin list and log are kept.</>, 'Seed now', true)) {
                try { await seedDatabase(seedState(), user.email); toast('Database seeded') } catch (err) { toast((err as Error).message, 'err') }
              }
            }}><FileJson className="h-4 w-4" /> Seed live database from seed-data.json</Btn>
          </div>
        )}
      </div>
    </div>
  )
}
