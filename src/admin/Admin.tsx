import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, CalendarClock, Database, Eye, EyeOff, History, ListChecks, LogIn, LogOut, Network, RotateCcw,
  Power, Send, ShieldCheck, ShieldX, UserCog, Users,
} from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppState } from '../lib/types'
import { useLive, StaticProvider } from '../lib/live'
import { countChanges, loadDraft, publish, saveDraft, setSiteClosed, signIn, signOut, watchUser, type AdminUser } from '../lib/store'
import { firebaseEnabled } from '../lib/firebase'
import { markAdminPresence } from '../lib/usePresence'
import { findIssues, type Issue } from '../lib/clashes'
import { LogoTile, SportChip, Stars } from '../components/brand'
import { Bracket } from '../components/Bracket'
import { AdminUiProvider, Btn, useAdminUi } from './ui'
import { TeamsTab } from './TeamsTab'
import { DrawTab } from './DrawTab'
import { ResultsTab } from './ResultsTab'
import { ScheduleTab } from './ScheduleTab'
import { PlayersTab } from './PlayersTab'
import { AdminsTab, DataTab, LogTab } from './OtherTabs'

interface AdminCtx {
  user: AdminUser
  live: AppState
  draft: AppState
  base: AppState
  dirty: boolean
  changes: number
  update: (fn: (s: AppState) => AppState) => void
  replaceDraft: (s: AppState) => void
  patchBoth: (fn: (s: AppState) => AppState) => void
  sportId: string
  setSportId: (id: string) => void
  issues: Issue[]
  doPublish: (note?: string, state?: AppState) => Promise<void>
}
const Ctx = createContext<AdminCtx | null>(null)
export const useAdmin = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAdmin outside admin')
  return c
}

export function AdminPage() {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => watchUser((u, l) => { setUser(u); setLoading(l) }), [])
  return (
    <AdminUiProvider>
      {loading ? <Center><div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" /></Center>
        : !user ? <SignIn />
          : !user.role ? <NoAccess user={user} />
            : <Console user={user} />}
    </AdminUiProvider>
  )
}

function Center({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center p-4">
      <div className="beam" />
      <Stars count={50} />
      <div className="relative">{children}</div>
    </div>
  )
}

function SignIn() {
  const { toast } = useAdminUi()
  return (
    <Center>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-strong w-full max-w-sm rounded-3xl p-8 text-center">
        <LogoTile size={84} className="mx-auto" />
        <div className="mt-5 font-head text-xs font-extrabold uppercase tracking-[0.3em] text-brand">Organisers only</div>
        <h1 className="font-display text-4xl uppercase">Admin panel</h1>
        <p className="mt-2 text-sm text-soft">{firebaseEnabled ? 'Sign in with the Google account that was given admin access.' : 'Demo mode: Firebase is not connected yet, so changes stay in this browser.'}</p>
        <Btn kind="primary" className="mt-6 w-full py-3" onClick={() => signIn().catch((e) => toast(String(e.message ?? e), 'err'))}>
          <LogIn className="h-4 w-4" /> {firebaseEnabled ? 'Sign in with Google' : 'Enter demo admin'}
        </Btn>
        <Link to="/" className="mt-4 inline-flex items-center gap-1 text-sm text-soft hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to the view</Link>
      </motion.div>
    </Center>
  )
}

function NoAccess({ user }: { user: AdminUser }) {
  return (
    <Center>
      <div className="glass-strong max-w-sm rounded-3xl p-8 text-center">
        <ShieldX className="mx-auto h-12 w-12 text-live" />
        <h1 className="mt-3 font-display text-3xl uppercase">You do not have admin access</h1>
        <p className="mt-2 text-sm text-soft">Signed in as {user.email}. Ask the owner to add this email in the Admins tab.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Link to="/" className="rounded-xl bg-brand px-4 py-2 font-head text-sm font-bold text-ground">Back to the view</Link>
          <Btn onClick={() => signOut()}>Sign out</Btn>
        </div>
      </div>
    </Center>
  )
}

const TABS = [
  { id: 'teams', label: 'Teams', icon: Users },
  { id: 'draw', label: 'Draw', icon: Network },
  { id: 'results', label: 'Results', icon: ListChecks },
  { id: 'schedule', label: 'Schedule', icon: CalendarClock },
  { id: 'players', label: 'Players & photos', icon: UserCog },
  { id: 'log', label: 'Activity', icon: History },
  { id: 'data', label: 'Import / export', icon: Database },
  { id: 'admins', label: 'Admins', icon: ShieldCheck },
] as const

function Console({ user }: { user: AdminUser }) {
  const { rawState: live, meta } = useLive()
  const { toast, confirm } = useAdminUi()
  const [draftState, setDraftState] = useState<{ state: AppState; base: AppState } | null>(null)
  const [dirty, setDirtyState] = useState(false)
  const dirtyRef = useRef(false)
  const setDirty = useCallback((v: boolean) => { dirtyRef.current = v; setDirtyState(v) }, [])
  const [loaded, setLoaded] = useState(false)
  const [tab, setTab] = useState<string>(() => sessionStorage.getItem('cg-admin-tab') ?? 'teams')
  const [sportId, setSportId] = useState(() => sessionStorage.getItem('cg-admin-sport') ?? 'BD')
  const [preview, setPreview] = useState(true)
  const [busy, setBusy] = useState(false)
  // counts this tab as "admin online" while the console is open
  useEffect(() => { markAdminPresence(true); return () => markAdminPresence(false) }, [])
  useEffect(() => { sessionStorage.setItem('cg-admin-tab', tab) }, [tab])
  useEffect(() => { sessionStorage.setItem('cg-admin-sport', sportId) }, [sportId])

  useEffect(() => {
    loadDraft(user.email).then((d) => {
      if (d) { setDraftState(d); setDirty(true) }
      setLoaded(true)
    }).catch(() => setLoaded(true))
  }, [user.email])

  // when there is no draft, the working copy follows live
  const draft = dirty && draftState ? draftState.state : live
  const base = dirty && draftState ? draftState.base : live

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const persist = useCallback((d: { state: AppState; base: AppState } | null) => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => { saveDraft(user.email, d).catch((e) => toast('Could not save draft: ' + e.message, 'err')) }, 600)
  }, [user.email, toast])

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setDraftState((prev) => {
      const cur = dirtyRef.current && prev ? prev : { state: live, base: live }
      const next = { state: fn(cur.state), base: cur.base }
      persist(next)
      return next
    })
    setDirty(true)
  }, [live, persist, setDirty])

  const replaceDraft = useCallback((s: AppState) => update(() => s), [update])
  /** apply something that already went live (results, photos) to the draft and its base */
  const patchBoth = useCallback((fn: (s: AppState) => AppState) => {
    if (!dirtyRef.current) return
    setDraftState((prev) => {
      if (!prev) return prev
      const next = { state: fn(prev.state), base: fn(prev.base) }
      persist(next)
      return next
    })
  }, [persist])

  const changes = useMemo(() => (dirty ? countChanges(draft, base) : 0), [dirty, draft, base])
  const issues = useMemo(() => findIssues(draft), [draft])

  const doPublish = useCallback(async (note?: string, state?: AppState) => {
    const target = state ?? draft
    const hard = findIssues(target).filter((i) => i.kind !== 'team')
    if (hard.length && !(await confirm('Publish with problems?', <>The clash checker found <b className="text-white">{hard.length}</b> problem{hard.length > 1 ? 's' : ''}. Everyone will see this schedule. Publish anyway?</>, 'Publish anyway', true))) return
    setBusy(true)
    try {
      const conflicts: string[] = []
      const n = await publish(target, base, live, user.email, note, conflicts)
      setDirty(false)
      setDraftState(null)
      await saveDraft(user.email, null)
      const kept = conflicts.length ? ` ${conflicts.length} older change${conflicts.length > 1 ? 's were' : ' was'} skipped because someone published a newer version.` : ''
      toast(n ? `Published ${n} change${n > 1 ? 's' : ''}. The View updates now.${kept}` : `Nothing to publish.${kept}`)
    } catch (e) {
      toast('Publish failed: ' + (e as Error).message, 'err')
    } finally { setBusy(false) }
  }, [draft, base, live, user.email, toast, confirm])

  const discard = async () => {
    if (!(await confirm('Discard draft?', 'All unpublished changes will be thrown away.', 'Discard', true))) return
    setDirty(false); setDraftState(null); await saveDraft(user.email, null)
    toast('Draft discarded')
  }

  if (!loaded) return <Center><div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" /></Center>
  const hardIssues = issues.filter((i) => i.kind !== 'team').length
  const sport = draft.sports.find((s) => s.id === sportId) ?? draft.sports[0]

  const toggleSite = async (close: boolean) => {
    const ok = await confirm(
      close ? 'Close the site?' : 'Reopen the site?',
      close ? 'Everyone who opens the public link or the TV will see the "That\'s a wrap" page until you reopen it. You stay signed in here.' : 'The public link and the TV go back to the live schedule for everyone.',
      close ? 'Close site' : 'Reopen site',
      close,
    )
    if (!ok) return
    setBusy(true)
    try {
      await setSiteClosed(close, user.email)
      toast(close ? 'Site closed. Every link now shows the event-over page.' : 'Site reopened.')
    } catch (e) {
      toast('Could not change the site: ' + (e as Error).message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Ctx.Provider value={{ user, live, draft, base, dirty, changes, update, replaceDraft, patchBoth, sportId: sport?.id ?? 'BD', setSportId, issues, doPublish }}>
      <div className="min-h-dvh">
        {/* top bar */}
        <header className="glass-strong sticky top-0 z-40 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-5">
            <Link to="/" className="flex items-center gap-2"><LogoTile size={36} /><span className="hidden font-display text-xl uppercase sm:inline">Admin</span></Link>
            {!firebaseEnabled && <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/40">Demo mode · this browser only</span>}
            {meta.unseeded && <span className="rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/40">Database is empty · seed it in Import / export</span>}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <AnimatePresence>
                {dirty && (
                  <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="rounded-full bg-brand/20 px-3 py-1 font-head text-xs font-bold text-brand-soft ring-1 ring-brand/40">
                    Draft · {changes} unpublished change{changes === 1 ? '' : 's'}
                  </motion.span>
                )}
              </AnimatePresence>
              {dirty && <Btn kind="soft" onClick={discard}><RotateCcw className="h-4 w-4" /> Discard</Btn>}
              <Btn kind="primary" disabled={!dirty || !changes || busy} onClick={() => doPublish()}><Send className="h-4 w-4" /> {busy ? 'Publishing…' : 'Publish'}</Btn>
              <Btn kind="soft" className="hidden xl:inline-flex" onClick={() => setPreview((p) => !p)} title="Toggle live preview">{preview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Btn>
              <span className="hidden items-center gap-2 text-xs text-soft md:flex">
                {user.photo && <img src={user.photo} alt="" className="h-7 w-7 rounded-full" />}
                {user.email} · {user.role}
              </span>
              {!live.event.closed && <Btn kind="soft" onClick={() => toggleSite(true)} title="Event over: switch every link to the closed page"><Power className="h-4 w-4" /> Close site</Btn>}
              <Btn kind="soft" onClick={() => signOut()} title="Sign out"><LogOut className="h-4 w-4" /></Btn>
            </div>
          </div>
          {live.event.closed && (
            <div className="flex flex-wrap items-center gap-3 border-y border-brand/30 bg-brand/15 px-3 py-2 text-sm sm:px-5">
              <Power className="h-4 w-4 text-brand" />
              <span className="font-head font-bold">The site is closed.</span>
              <span className="text-soft">Visitors, the TV and the admin link show the &ldquo;That&rsquo;s a wrap&rdquo; page. You can still work here.</span>
              <Btn kind="primary" className="ml-auto" disabled={busy} onClick={() => toggleSite(false)}><Power className="h-4 w-4" /> Reopen site</Btn>
            </div>
          )}
          <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 sm:px-5">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`relative flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 font-head text-sm font-bold transition ${tab === t.id ? 'text-white' : 'text-soft hover:text-white'}`}>
                {tab === t.id && <motion.span layoutId="admin-tab" className="absolute inset-0 rounded-xl bg-white/12 ring-1 ring-white/15" />}
                <t.icon className="relative h-4 w-4" />
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </nav>
        </header>

        <div className={`grid gap-4 p-3 sm:p-5 ${preview ? 'xl:grid-cols-[minmax(0,1fr)_420px]' : ''}`}>
          <div className="min-w-0 space-y-4">
            <ClashPanel />
            {['teams', 'draw', 'results', 'schedule'].includes(tab) && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto">
                {draft.sports.map((s) => (
                  <button key={s.id} onClick={() => setSportId(s.id)} className={`shrink-0 rounded-full transition ${s.id === sport?.id ? 'scale-105' : 'opacity-50 hover:opacity-100'}`}>
                    <SportChip id={s.id} name={s.name} />
                  </button>
                ))}
              </div>
            )}
            <AnimatePresence mode="wait">
              <motion.div key={tab + (sport?.id ?? '')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
                {tab === 'teams' && <TeamsTab />}
                {tab === 'draw' && <DrawTab />}
                {tab === 'results' && <ResultsTab />}
                {tab === 'schedule' && <ScheduleTab />}
                {tab === 'players' && <PlayersTab />}
                {tab === 'log' && <LogTab />}
                {tab === 'data' && <DataTab />}
                {tab === 'admins' && <AdminsTab />}
              </motion.div>
            </AnimatePresence>
          </div>
          {preview && sport && (
            <aside className="hidden xl:block">
              <div className="sticky top-[120px] space-y-3">
                <div className="flex items-center gap-2 font-head text-xs font-extrabold uppercase tracking-[0.25em] text-soft">
                  <Eye className="h-4 w-4 text-brand" /> Preview {dirty ? '(draft)' : '(live)'}
                </div>
                <div className="glass max-h-[calc(100dvh-170px)] overflow-auto rounded-2xl p-3 thin-scroll">
                  <StaticProvider state={draft}>
                    <Bracket sport={sport} />
                  </StaticProvider>
                </div>
              </div>
            </aside>
          )}
        </div>
        {hardIssues > 0 && <span className="sr-only">{hardIssues} clashes</span>}
      </div>
    </Ctx.Provider>
  )
}

function ClashPanel() {
  const { issues } = useAdmin()
  const [open, setOpen] = useState(false)
  const hard = issues.filter((i) => i.kind !== 'team')
  const soft = issues.filter((i) => i.kind === 'team')
  const ok = !issues.length
  return (
    <div className={`glass rounded-2xl ${hard.length ? 'ring-1 ring-live/50' : ''}`}>
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        {ok ? <ShieldCheck className="h-5 w-5 text-emerald-300" /> : <AlertTriangle className={`h-5 w-5 ${hard.length ? 'text-live' : 'text-amber-300'}`} />}
        <span className="font-head text-sm font-bold">Clash checker</span>
        {hard.length > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-live px-1.5 text-xs font-extrabold">{hard.length}</span>}
        {soft.length > 0 && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-200">{soft.length} team warning{soft.length > 1 ? 's' : ''}</span>}
        <span className="ml-auto text-xs text-soft">{ok ? 'No clashes. Everyone can make every match.' : open ? 'Hide' : 'Show details'}</span>
      </button>
      <AnimatePresence>
        {open && !ok && (
          <motion.ul initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden px-4">
            {[...hard, ...soft].map((i, k) => (
              <li key={k} className="flex gap-2 border-t border-white/8 py-2 text-sm">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${i.kind === 'team' ? 'bg-amber-300' : 'bg-live'}`} />
                <span><span className="font-bold uppercase text-soft">{i.kind}</span> · {i.message}</span>
              </li>
            ))}
            <li className="h-2" />
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
