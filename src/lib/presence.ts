/**
 * "Who is on the site right now" counter.
 *
 * Every open tab writes presence/{tabId} = { at: serverTime } about every 90 s while visible
 * (and adminPresence/{tabId} when an admin is signed in). Viewers count the documents touched
 * in the last ~3.5 minutes with a count query (cheap: one read per poll, whatever the crowd size).
 * stats/visits counts each browser once.
 */
import {
  collection, deleteDoc, doc, getCountFromServer, getDoc, increment, query, serverTimestamp, setDoc, Timestamp, where,
} from 'firebase/firestore'
import { db, firebaseEnabled } from './firebase'

export interface Presence { watching: number; admins: number; visits: number | null }

// Tuned for the free Firestore plan (20k writes / 50k reads a day) with a few hundred visitors.
const HEARTBEAT_MS = 150_000
const WINDOW_MS = 330_000
const POLL_MS = 120_000

const tabId = (() => {
  try {
    let id = sessionStorage.getItem('cg-tab')
    if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('cg-tab', id) }
    return id
  } catch { return Math.random().toString(36).slice(2) }
})()

let isAdmin = false
let started = false

async function beat() {
  if (!firebaseEnabled || !db) return
  try {
    await setDoc(doc(db, 'presence', tabId), { at: serverTimestamp() })
    if (isAdmin) await setDoc(doc(db, 'adminPresence', tabId), { at: serverTimestamp() })
  } catch { /* offline or rules not deployed yet: counter just shows less */ }
}

async function leave() {
  if (!db) return
  try { await deleteDoc(doc(db, 'presence', tabId)) } catch { /* ignore */ }
  try { await deleteDoc(doc(db, 'adminPresence', tabId)) } catch { /* ignore */ }
}

function start() {
  if (started || !firebaseEnabled || !db) return
  started = true
  beat()
  setInterval(beat, HEARTBEAT_MS)
  // a tab in the background still counts (phones pause it; it drops off after ~4 min)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') beat() })
  window.addEventListener('pagehide', () => { leave() })
  // count each browser once
  try {
    if (!localStorage.getItem('cg-visit-counted')) {
      setDoc(doc(db, 'stats', 'visits'), { count: increment(1) }, { merge: true })
        .then(() => localStorage.setItem('cg-visit-counted', '1'))
        .catch(() => { /* ignore */ })
    }
  } catch { /* ignore */ }
}

/** Mark this tab as a signed-in admin (shown as "admins online"). */
export function setPresenceAdmin(v: boolean) {
  isAdmin = v
  if (!db) return
  if (v) beat()
  else deleteDoc(doc(db, 'adminPresence', tabId)).catch(() => { /* ignore */ })
}

let polls = 0
let last: Presence = { watching: 1, admins: 0, visits: null }
async function read(): Promise<Presence> {
  const since = Timestamp.fromMillis(Date.now() - WINDOW_MS)
  // "watching" every poll; admins and total visits change slowly, so every third poll
  const full = polls++ % 3 === 0
  const [w, a, v] = await Promise.all([
    getCountFromServer(query(collection(db!, 'presence'), where('at', '>', since))),
    full ? getCountFromServer(query(collection(db!, 'adminPresence'), where('at', '>', since))) : null,
    full ? getDoc(doc(db!, 'stats', 'visits')) : null,
  ])
  last = {
    watching: Math.max(1, w.data().count),
    admins: a ? a.data().count : last.admins,
    visits: v ? (v.exists() ? Number(v.data().count) || null : null) : last.visits,
  }
  return last
}

/** Start tracking this tab and poll the counts. Returns an unsubscribe function. */
export function watchPresence(cb: (p: Presence) => void): () => void {
  if (!firebaseEnabled || !db) {
    cb({ watching: 1, admins: isAdmin ? 1 : 0, visits: null })
    return () => {}
  }
  start()
  let dead = false
  const poll = () => read().then((p) => { if (!dead) cb(p) }).catch(() => { /* keep last value */ })
  // first count after our own heartbeat has landed
  const first = setTimeout(poll, 1500)
  const id = setInterval(() => { if (document.visibilityState !== 'hidden') poll() }, POLL_MS)
  return () => { dead = true; clearTimeout(first); clearInterval(id) }
}
