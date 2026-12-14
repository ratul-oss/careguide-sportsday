/**
 * Data layer. Two back-ends with the same API:
 *  - Firebase (Firestore realtime + Google Auth) when VITE_FIREBASE_* is configured
 *  - Local demo mode (localStorage, syncs across tabs) when it is not
 *
 * Firestore layout (one document per team and per match):
 *   event/main · sports/{sportId} · sports/{sportId}/teams/{teamId}
 *   sports/{sportId}/matches/{matchId} · players/{playerId} · admins/{email}
 *   log/{autoId} · drafts/{email}
 */
import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocFromServer, getDocs, limit, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, setDoc, writeBatch, type DocumentData, type Unsubscribe,
} from 'firebase/firestore'
import { app, db, firebaseEnabled } from './firebase'

// Auth is only needed by admins, so it is loaded on demand.
const authMod = () => import('firebase/auth')
async function getAuthInstance() {
  const m = await authMod()
  return { m, auth: m.getAuth(app!) }
}
import type { AppState, Match, Player, Sport, Team } from './types'
import { seedState } from './seed'
import { applyResult } from './bracket'

export type Docs = Map<string, Record<string, unknown>>

export const playerId = (name: string) =>
  name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'player'

// ---------------------------------------------------------------------------
// State <-> documents
// ---------------------------------------------------------------------------

const clean = (o: object) => JSON.parse(JSON.stringify(o)) as Record<string, unknown>

export function toDocs(state: AppState): Docs {
  const d: Docs = new Map()
  d.set('event/main', clean(state.event))
  state.sports.forEach((s, i) => {
    const { teams, matches, ...meta } = s
    d.set(`sports/${s.id}`, clean({ ...meta, order: i }))
    teams.forEach((t, j) => d.set(`sports/${s.id}/teams/${t.id}`, clean({ ...t, order: j, locked: !!t.locked })))
    matches.forEach((m) => d.set(`sports/${s.id}/matches/${m.id}`, clean({ ...m, pinned: !!m.pinned })))
  })
  for (const p of Object.values(state.players)) d.set(`players/${playerId(p.name)}`, clean(p))
  return d
}

export function fromDocs(d: Docs): AppState | null {
  const event = d.get('event/main') as unknown as AppState['event'] | undefined
  if (!event) return null
  const sports: Sport[] = []
  for (const [path, data] of d) {
    const parts = path.split('/')
    if (parts[0] === 'sports' && parts.length === 2) sports.push({ ...(data as unknown as Sport), teams: [], matches: [] })
  }
  sports.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const byId = new Map(sports.map((s) => [s.id, s]))
  for (const [path, data] of d) {
    const parts = path.split('/')
    if (parts[0] !== 'sports' || parts.length !== 4) continue
    const s = byId.get(parts[1])
    if (!s) continue
    if (parts[2] === 'teams') s.teams.push(data as unknown as Team)
    else s.matches.push(data as unknown as Match)
  }
  for (const s of sports) s.teams.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const players: Record<string, Player> = {}
  for (const [path, data] of d) if (path.startsWith('players/')) players[(data as unknown as Player).name] = data as unknown as Player
  return { event, sports, players }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export type Op =
  | { kind: 'set'; path: string; data: Record<string, unknown> }
  | { kind: 'update'; path: string; fields: Record<string, unknown> } // undefined value = delete field
  | { kind: 'delete'; path: string }

/**
 * Three-way field merge: only what the draft changed relative to its base is written,
 * so two admins editing different teams / matches never overwrite each other.
 */
export function diffOps(draft: AppState, base: AppState, live: AppState | null, conflicts?: string[]): Op[] {
  const dd = toDocs(draft)
  const bd = toDocs(base)
  const ld = live ? toDocs(live) : new Map()
  const ops: Op[] = []
  for (const [path, data] of dd) {
    const b = bd.get(path)
    if (!b || !ld.has(path)) {
      if (!same(data, ld.get(path))) ops.push({ kind: 'set', path, data })
      continue
    }
    const l = ld.get(path) as Record<string, unknown>
    const fields: Record<string, unknown> = {}
    for (const k of new Set([...Object.keys(data), ...Object.keys(b)])) {
      if (same(data[k], b[k])) continue
      // Someone published a different value since this draft was started: the live value wins,
      // so an old draft can never bring back outdated data.
      if (live && !same(b[k], l[k]) && !(k === 'photo')) { conflicts?.push(`${path}.${k}`); continue }
      fields[k] = data[k]
    }
    if (Object.keys(fields).length) ops.push({ kind: 'update', path, fields })
  }
  for (const path of bd.keys()) {
    if (dd.has(path) || !ld.has(path)) continue
    if (live && !same(bd.get(path), ld.get(path))) { conflicts?.push(path); continue }
    ops.push({ kind: 'delete', path })
  }
  return ops
}

export function countChanges(draft: AppState, base: AppState) {
  return diffOps(draft, base, base).length
}

function applyOpsToDocs(d: Docs, ops: Op[]): Docs {
  const out: Docs = new Map(d)
  for (const op of ops) {
    if (op.kind === 'set') out.set(op.path, op.data)
    else if (op.kind === 'delete') out.delete(op.path)
    else {
      const cur = { ...(out.get(op.path) ?? {}) }
      for (const [k, v] of Object.entries(op.fields)) if (v === undefined) delete cur[k]
      else cur[k] = v
      out.set(op.path, cur)
    }
  }
  return out
}

/** Log snapshots drop uploaded (data:) photos to stay small. */
export function stripPhotos(state: AppState): AppState {
  const players: Record<string, Player> = {}
  for (const [k, p] of Object.entries(state.players)) players[k] = p.photo?.startsWith('data:') ? { name: p.name } : p
  return { ...state, players }
}

export function describeOps(ops: Op[]) {
  const c = { teams: 0, matches: 0, players: 0, sports: 0, event: 0 }
  for (const op of ops) {
    if (op.path.includes('/teams/')) c.teams++
    else if (op.path.includes('/matches/')) c.matches++
    else if (op.path.startsWith('players/')) c.players++
    else if (op.path.startsWith('sports/')) c.sports++
    else c.event++
  }
  return Object.entries(c).filter(([, n]) => n).map(([k, n]) => `${n} ${n === 1 ? k.replace(/es$|s$/, '') : k}`).join(', ') || 'no changes'
}

// ---------------------------------------------------------------------------
// Live subscription
// ---------------------------------------------------------------------------

export interface LiveMeta {
  source: 'firebase' | 'local'
  fromCache: boolean
  updatedAt: number
  unseeded: boolean
}

const LOCAL_LIVE = 'cg-live-v1'
const LOCAL_LOG = 'cg-log-v1'
const LOCAL_ADMINS = 'cg-admins-v1'
const localDraftKey = (email: string) => `cg-draft-v1:${email}`

function readLocalLive(): AppState {
  try {
    const raw = localStorage.getItem(LOCAL_LIVE)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return seedState()
}

export function subscribeLive(cb: (s: AppState, meta: LiveMeta) => void): () => void {
  if (!firebaseEnabled || !db) {
    const emit = () => cb(readLocalLive(), { source: 'local', fromCache: false, updatedAt: Date.now(), unseeded: false })
    emit()
    const onStorage = (e: StorageEvent) => { if (e.key === LOCAL_LIVE) emit() }
    const onLocal = () => emit()
    window.addEventListener('storage', onStorage)
    window.addEventListener('cg-local-live', onLocal)
    return () => { window.removeEventListener('storage', onStorage); window.removeEventListener('cg-local-live', onLocal) }
  }
  const fdb = db
  const docs: Docs = new Map()
  const subs = new Map<string, Unsubscribe>()
  let fromCache = true
  let timer: ReturnType<typeof setTimeout> | null = null
  let gotEvent = false
  const flush = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      const st = fromDocs(docs)
      if (st) cb(st, { source: 'firebase', fromCache, updatedAt: Date.now(), unseeded: false })
      else if (gotEvent) cb(seedState(), { source: 'firebase', fromCache, updatedAt: Date.now(), unseeded: true })
    }, 60)
  }
  const replaceUnder = (prefix: string, depth: number, snapDocs: { id: string; data: () => DocumentData }[]) => {
    for (const k of [...docs.keys()]) if (k.startsWith(prefix) && k.split('/').length === depth) docs.delete(k)
    for (const d of snapDocs) docs.set(prefix + d.id, d.data())
  }
  subs.set('event', onSnapshot(doc(fdb, 'event/main'), { includeMetadataChanges: true }, (s) => {
    gotEvent = true
    fromCache = s.metadata.fromCache
    if (s.exists()) docs.set('event/main', s.data())
    else docs.delete('event/main')
    flush()
  }))
  subs.set('players', onSnapshot(collection(fdb, 'players'), (s) => { replaceUnder('players/', 2, s.docs); flush() }))
  subs.set('sports', onSnapshot(collection(fdb, 'sports'), (s) => {
    replaceUnder('sports/', 2, s.docs)
    const ids = new Set(s.docs.map((d) => d.id))
    for (const id of ids) {
      for (const sub of ['teams', 'matches'] as const) {
        const key = `${id}/${sub}`
        if (subs.has(key)) continue
        subs.set(key, onSnapshot(collection(fdb, 'sports', id, sub), (cs) => { replaceUnder(`sports/${id}/${sub}/`, 4, cs.docs); flush() }))
      }
    }
    for (const [key, un] of subs) {
      const sid = key.split('/')[0]
      if (key.includes('/') && !ids.has(sid)) {
        un(); subs.delete(key)
        for (const k of [...docs.keys()]) if (k.startsWith(`sports/${sid}/`)) docs.delete(k)
      }
    }
    flush()
  }))
  return () => { subs.forEach((u) => u()); if (timer) clearTimeout(timer) }
}

// ---------------------------------------------------------------------------
// Auth + admins
// ---------------------------------------------------------------------------

export interface AdminUser {
  email: string
  name: string
  photo?: string
  role: 'owner' | 'admin' | null
}

export function watchUser(cb: (u: AdminUser | null, loading: boolean) => void): () => void {
  if (!firebaseEnabled || !app) {
    const on = localStorage.getItem('cg-demo-signed-in') === '1'
    cb(on ? { email: 'demo@local', name: 'Demo owner', role: 'owner' } : null, false)
    const h = () => cb(localStorage.getItem('cg-demo-signed-in') === '1' ? { email: 'demo@local', name: 'Demo owner', role: 'owner' } : null, false)
    window.addEventListener('cg-demo-auth', h)
    return () => window.removeEventListener('cg-demo-auth', h)
  }
  let unsub = () => {}
  let cancelled = false
  getAuthInstance().then(({ m, auth }) => {
    if (cancelled) return
    unsub = m.onAuthStateChanged(auth, async (u) => {
    if (!u?.email) return cb(null, false)
    cb({ email: u.email.toLowerCase(), name: u.displayName ?? u.email, photo: u.photoURL ?? undefined, role: null }, true)
    // The connection may not be ready right after page load ("client is offline"), so retry
    // before deciding someone has no access. A permission error means: not an admin.
    let role: AdminUser['role'] = null
    for (let attempt = 0; attempt < 6 && !cancelled; attempt++) {
      try {
        const ref = doc(db!, 'admins', u.email.toLowerCase())
        let snap = await getDoc(ref)
        if (!snap.exists() && snap.metadata.fromCache) snap = await getDocFromServer(ref)
        role = snap.exists() ? ((snap.data().role as AdminUser['role']) ?? 'admin') : null
        break
      } catch (e) {
        if ((e as { code?: string }).code === 'permission-denied') { role = null; break }
        await new Promise((r) => setTimeout(r, 1000 + attempt * 1000))
      }
    }
    if (cancelled) return
    cb({ email: u.email.toLowerCase(), name: u.displayName ?? u.email, photo: u.photoURL ?? undefined, role }, false)
    })
  }).catch(() => {
    // sign-in code could not load (offline, or a page left open across a deploy): treat as signed out
    if (!cancelled) cb(null, false)
  })
  return () => { cancelled = true; unsub() }
}

export async function signIn() {
  if (!firebaseEnabled || !app) {
    localStorage.setItem('cg-demo-signed-in', '1')
    window.dispatchEvent(new Event('cg-demo-auth'))
    return
  }
  const { m, auth } = await getAuthInstance()
  await m.signInWithPopup(auth, new m.GoogleAuthProvider())
}
export async function signOut() {
  if (!firebaseEnabled || !app) {
    localStorage.removeItem('cg-demo-signed-in')
    window.dispatchEvent(new Event('cg-demo-auth'))
    return
  }
  const { m, auth } = await getAuthInstance()
  await m.signOut(auth)
}

export interface AdminEntry { email: string; role: 'owner' | 'admin'; addedBy?: string }

export function watchAdmins(cb: (list: AdminEntry[]) => void): () => void {
  if (!firebaseEnabled || !db) {
    const read = () => cb(JSON.parse(localStorage.getItem(LOCAL_ADMINS) ?? '[{"email":"demo@local","role":"owner"}]'))
    read()
    window.addEventListener('cg-local-admins', read)
    return () => window.removeEventListener('cg-local-admins', read)
  }
  return onSnapshot(collection(db, 'admins'), (s) => cb(s.docs.map((d) => ({ email: d.id, ...(d.data() as { role: 'owner' | 'admin'; addedBy?: string }) }))), () => cb([]))
}

export async function setAdmin(email: string, role: 'owner' | 'admin', by: string) {
  const e = email.trim().toLowerCase()
  if (!firebaseEnabled || !db) {
    const list: AdminEntry[] = JSON.parse(localStorage.getItem(LOCAL_ADMINS) ?? '[{"email":"demo@local","role":"owner"}]')
    localStorage.setItem(LOCAL_ADMINS, JSON.stringify([...list.filter((a) => a.email !== e), { email: e, role, addedBy: by }]))
    window.dispatchEvent(new Event('cg-local-admins'))
    return
  }
  await setDoc(doc(db, 'admins', e), { role, addedBy: by, addedAt: serverTimestamp() })
  await addLog(by, `Gave ${role} access to ${e}`)
}

export async function removeAdmin(email: string, by: string) {
  if (!firebaseEnabled || !db) {
    const list: AdminEntry[] = JSON.parse(localStorage.getItem(LOCAL_ADMINS) ?? '[]')
    localStorage.setItem(LOCAL_ADMINS, JSON.stringify(list.filter((a) => a.email !== email)))
    window.dispatchEvent(new Event('cg-local-admins'))
    return
  }
  await deleteDoc(doc(db, 'admins', email))
  await addLog(by, `Removed admin access for ${email}`)
}

// ---------------------------------------------------------------------------
// Activity log
// ---------------------------------------------------------------------------

export interface LogEntry {
  id: string
  at: number
  by: string
  summary: string
  before?: string // JSON of the live state before a publish (for undo)
  undone?: boolean
}

function localLog(): LogEntry[] {
  try { return JSON.parse(localStorage.getItem(LOCAL_LOG) ?? '[]') } catch { return [] }
}
function pushLocalLog(e: Omit<LogEntry, 'id' | 'at'>) {
  const list = [{ ...e, id: String(Date.now()), at: Date.now() }, ...localLog()].slice(0, 40)
  localStorage.setItem(LOCAL_LOG, JSON.stringify(list))
  window.dispatchEvent(new Event('cg-local-log'))
}

/** Switch the whole site off (event over) or back on. Only this one field of event/main is written. */
export async function setSiteClosed(closed: boolean, by: string) {
  if (!firebaseEnabled || !db) throw new Error('Firebase is not connected')
  await setDoc(doc(db, 'event/main'), { closed }, { merge: true })
  await addLog(by, closed ? 'Closed the site: every link shows the event-over page' : 'Reopened the site')
}

export async function addLog(by: string, summary: string, before?: AppState) {
  const entry = { by, summary, ...(before ? { before: JSON.stringify(stripPhotos(before)) } : {}) }
  if (!firebaseEnabled || !db) return pushLocalLog(entry)
  const ref = doc(collection(db, 'log'))
  await setDoc(ref, { ...entry, at: serverTimestamp() })
}

export function watchLog(cb: (l: LogEntry[]) => void): () => void {
  if (!firebaseEnabled || !db) {
    const r = () => cb(localLog())
    r()
    window.addEventListener('cg-local-log', r)
    return () => window.removeEventListener('cg-local-log', r)
  }
  return onSnapshot(query(collection(db, 'log'), orderBy('at', 'desc'), limit(40)), (s) =>
    cb(s.docs.map((d) => {
      const x = d.data()
      return { id: d.id, at: x.at?.toMillis?.() ?? Date.now(), by: x.by, summary: x.summary, before: x.before, undone: x.undone }
    })), () => cb([]))
}

// ---------------------------------------------------------------------------
// Publish / undo / results
// ---------------------------------------------------------------------------

export async function executeOps(ops: Op[], live: AppState | null) {
  if (!firebaseEnabled || !db) {
    const next = fromDocs(applyOpsToDocs(toDocs(live ?? readLocalLive()), ops))
    if (next) localStorage.setItem(LOCAL_LIVE, JSON.stringify(next))
    window.dispatchEvent(new Event('cg-local-live'))
    return
  }
  for (let i = 0; i < ops.length; i += 450) {
    const batch = writeBatch(db)
    for (const op of ops.slice(i, i + 450)) {
      const ref = doc(db, op.path)
      if (op.kind === 'set') batch.set(ref, op.data)
      else if (op.kind === 'delete') batch.delete(ref)
      else {
        const f: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(op.fields)) f[k] = v === undefined ? deleteField() : v
        batch.set(ref, f, { merge: true })
      }
    }
    await batch.commit()
  }
}

export async function publish(draft: AppState, base: AppState, live: AppState | null, by: string, note?: string, conflicts: string[] = []) {
  const ops = diffOps(draft, base, live, conflicts)
  if (!ops.length) return 0
  await executeOps(ops, live)
  await addLog(by, `Published ${describeOps(ops)}${note ? ` · ${note}` : ''}`, live ?? undefined)
  return ops.length
}

export async function undoPublish(entry: LogEntry, live: AppState, by: string) {
  if (!entry.before) return
  const before = JSON.parse(entry.before) as AppState
  // keep uploaded photos that were stripped from the snapshot
  for (const [k, p] of Object.entries(before.players)) if (!p.photo && live.players[k]?.photo) p.photo = live.players[k].photo
  const ops = diffOps(before, live, live)
  await executeOps(ops, live)
  if (firebaseEnabled && db) await setDoc(doc(db, 'log', entry.id), { undone: true }, { merge: true })
  else {
    localStorage.setItem(LOCAL_LOG, JSON.stringify(localLog().map((e) => (e.id === entry.id ? { ...e, undone: true } : e))))
  }
  await addLog(by, `Undid publish: ${entry.summary}`, live)
}

/** Result entry goes live immediately, in a transaction (downstream results are cleared). */
export async function setResultLive(sportId: string, matchId: string, winner: 'A' | 'B' | null, score: string | null, by: string, live: AppState) {
  const label = winner ? `${matchId}: ${score || 'winner'} set` : `${matchId}: result cleared`
  if (!firebaseEnabled || !db) {
    const next = { ...live, sports: live.sports.map((s) => (s.id === sportId ? applyResult(s, matchId, winner, score) : s)) }
    localStorage.setItem(LOCAL_LIVE, JSON.stringify(next))
    window.dispatchEvent(new Event('cg-local-live'))
    pushLocalLog({ by, summary: label })
    return
  }
  const fdb = db
  const sport = live.sports.find((s) => s.id === sportId)!
  await runTransaction(fdb, async (tx) => {
    const refs = sport.matches.map((m) => doc(fdb, 'sports', sportId, 'matches', m.id))
    const snaps = await Promise.all(refs.map((r) => tx.get(r)))
    const current: Sport = { ...sport, matches: snaps.filter((s) => s.exists()).map((s) => s.data() as Match) }
    const next = applyResult(current, matchId, winner, score)
    for (const m of next.matches) {
      const old = current.matches.find((x) => x.id === m.id)
      if (old && (old.winner !== m.winner || old.score !== m.score))
        tx.set(doc(fdb, 'sports', sportId, 'matches', m.id), { winner: m.winner, score: m.score }, { merge: true })
    }
  })
  await addLog(by, label)
}

/** Photo uploads go live straight away (they are not part of a draft). */
export async function setPlayerPhoto(name: string, photo: string | null, live: AppState, by: string) {
  if (!firebaseEnabled || !db) {
    const players = { ...live.players, [name]: { ...(live.players[name] ?? { name }), photo: photo ?? undefined } }
    localStorage.setItem(LOCAL_LIVE, JSON.stringify({ ...live, players }))
    window.dispatchEvent(new Event('cg-local-live'))
    return
  }
  await setDoc(doc(db, 'players', playerId(name)), { name, photo: photo ?? deleteField() }, { merge: true })
  await addLog(by, `${photo ? 'Updated' : 'Removed'} photo for ${name}`)
}

// ---------------------------------------------------------------------------
// Drafts
// ---------------------------------------------------------------------------

export interface Draft { state: AppState; base: AppState }

export async function loadDraft(email: string): Promise<Draft | null> {
  if (!firebaseEnabled || !db) {
    const raw = localStorage.getItem(localDraftKey(email))
    return raw ? JSON.parse(raw) : null
  }
  const s = await getDoc(doc(db, 'drafts', email))
  if (!s.exists()) return null
  const d = s.data()
  return { state: JSON.parse(d.state), base: JSON.parse(d.base) }
}

export async function saveDraft(email: string, draft: Draft | null) {
  if (!firebaseEnabled || !db) {
    if (draft) localStorage.setItem(localDraftKey(email), JSON.stringify(draft))
    else localStorage.removeItem(localDraftKey(email))
    return
  }
  if (!draft) return deleteDoc(doc(db, 'drafts', email))
  await setDoc(doc(db, 'drafts', email), { state: JSON.stringify(draft.state), base: JSON.stringify(stripPhotos(draft.base)), at: serverTimestamp() })
}

/** Owner-only: write the whole seed into an empty project. */
export async function seedDatabase(state: AppState, by: string) {
  let live: AppState | null = null
  if (firebaseEnabled && db) {
    const ev = await getDoc(doc(db, 'event/main'))
    if (ev.exists()) {
      // remove whatever is there first
      const sports = await getDocs(collection(db, 'sports'))
      const ops: Op[] = []
      for (const s of sports.docs) {
        for (const sub of ['teams', 'matches']) {
          const cs = await getDocs(collection(db, 'sports', s.id, sub))
          cs.docs.forEach((d) => ops.push({ kind: 'delete', path: `sports/${s.id}/${sub}/${d.id}` }))
        }
        ops.push({ kind: 'delete', path: `sports/${s.id}` })
      }
      const ps = await getDocs(collection(db, 'players'))
      ps.docs.forEach((d) => ops.push({ kind: 'delete', path: `players/${d.id}` }))
      await executeOps(ops, null)
    }
  } else {
    live = readLocalLive()
    localStorage.removeItem(LOCAL_LIVE)
  }
  const ops: Op[] = [...toDocs(state)].map(([path, data]) => ({ kind: 'set', path, data }))
  await executeOps(ops, null)
  await addLog(by, 'Loaded data from seed-data.json', live ?? undefined)
}
