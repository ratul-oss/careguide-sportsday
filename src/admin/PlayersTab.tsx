import { Camera, ImageOff, Search, Trash2, UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { sportColor } from '../lib/types'
import { addPlayer, removePlayer, renamePlayer, setPlayerSports } from '../lib/edits'
import { setPlayerPhoto } from '../lib/store'
import { Avatar, SportIcon } from '../components/brand'
import { useAdmin } from './Admin'
import { Btn, inputCls, useAdminUi } from './ui'

/** Resize to a 220px square JPEG (about 10 KB) so it fits in Firestore. */
async function toSmallJpeg(file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const S = 220
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')!
  const side = Math.min(bmp.width, bmp.height)
  ctx.drawImage(bmp, (bmp.width - side) / 2, Math.max(0, (bmp.height - side) / 2 * 0.6), side, side, 0, 0, S, S)
  return c.toDataURL('image/jpeg', 0.78)
}

function Row({ name }: { name: string }) {
  const { draft, live, update, user, patchBoth } = useAdmin()
  const { confirm, toast } = useAdminUi()
  const p = draft.players[name]
  const [val, setVal] = useState(name)
  const [title, setTitle] = useState(p.title ?? '')
  const file = useRef<HTMLInputElement>(null)
  const livePhoto = live.players[name]?.photo ?? p.photo
  const inLive = !!live.players[name]

  const upload = async (f: File) => {
    if (!inLive) return toast('Publish this new player first, then add the photo', 'err')
    try {
      const data = await toSmallJpeg(f)
      await setPlayerPhoto(name, data, live, user.email)
      patchBoth((s) => (s.players[name] ? { ...s, players: { ...s.players, [name]: { ...s.players[name], photo: data } } } : s))
      toast(`Photo saved for ${name}`)
    } catch (e) { toast('Upload failed: ' + (e as Error).message, 'err') }
  }

  return (
    <div className="glass flex flex-wrap items-center gap-3 rounded-2xl p-3">
      <button onClick={() => file.current?.click()} className="group relative" title="Upload photo">
        <Avatar name={name} photo={livePhoto} size={52} color="#F58C45" />
        <span className="absolute inset-0 grid place-items-center rounded-full bg-black/55 opacity-0 transition group-hover:opacity-100"><Camera className="h-5 w-5" /></span>
      </button>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
      <div className="flex min-w-[160px] flex-1 flex-col">
      <input value={val} onChange={(e) => setVal(e.target.value)} onBlur={() => {
        if (val.trim() === name) return
        if (draft.players[val.trim()]) { toast('A player with that name already exists', 'err'); setVal(name); return }
        update((s) => renamePlayer(s, name, val))
      }} className="min-w-[160px] flex-1 rounded-lg bg-transparent px-2 py-1 font-head font-extrabold outline-none hover:bg-white/5 focus:bg-white/8 focus:ring-1 focus:ring-brand" aria-label="Player name" />
      <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => {
        const t = title.trim()
        if (t === (p.title ?? '')) return
        update((s) => (s.players[name] ? { ...s, players: { ...s.players, [name]: t ? { ...s.players[name], title: t } : (({ title: _drop, ...rest }) => rest)(s.players[name]) } } : s))
      }} placeholder="Title (optional), e.g. Country Manager" className="rounded-lg bg-transparent px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-brand-soft outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-soft/40 hover:bg-white/5 focus:bg-white/8 focus:ring-1 focus:ring-brand" aria-label="Title" />
      </div>
      <div className="flex flex-wrap gap-1">
        {draft.sports.map((s) => {
          const on = !!p.sports?.includes(s.id)
          return (
            <button key={s.id} onClick={() => update((st) => setPlayerSports(st, name, on ? (p.sports ?? []).filter((x) => x !== s.id) : [...(p.sports ?? []), s.id]))} title={s.name} className={`grid h-8 w-8 place-items-center rounded-lg ring-1 transition ${on ? '' : 'opacity-35 ring-white/10 hover:opacity-70'}`} style={on ? { background: `${sportColor(s.id)}40`, boxShadow: `inset 0 0 0 1px ${sportColor(s.id)}` } : undefined}>
              <SportIcon id={s.id} className="h-4 w-4" />
            </button>
          )
        })}
      </div>
      {livePhoto && (
        <button title="Remove photo" onClick={async () => { await setPlayerPhoto(name, null, live, user.email); patchBoth((s) => (s.players[name] ? { ...s, players: { ...s.players, [name]: { ...s.players[name], photo: undefined } } } : s)); toast('Photo removed') }} className="rounded-lg p-2 text-soft hover:text-white"><ImageOff className="h-4 w-4" /></button>
      )}
      <button title="Remove player" onClick={async () => { if (await confirm(`Remove ${name}?`, 'They are taken out of every team.', 'Remove', true)) update((s) => removePlayer(s, name)) }} className="rounded-lg p-2 text-soft hover:text-live"><Trash2 className="h-4 w-4" /></button>
    </div>
  )
}

export function PlayersTab() {
  const { draft, update } = useAdmin()
  const { toast } = useAdminUi()
  const [q, setQ] = useState('')
  const [name, setName] = useState('')
  const [sports, setSports] = useState<string[]>([])
  const [filter, setFilter] = useState<'all' | 'nophoto'>('all')
  const names = Object.keys(draft.players).sort().filter((n) => n.toLowerCase().includes(q.toLowerCase())).filter((n) => filter === 'all' || !draft.players[n].photo)
  const withPhoto = Object.values(draft.players).filter((p) => p.photo).length
  return (
    <div className="space-y-4">
      <div className="glass rounded-2xl p-4">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; update((s) => addPlayer(s, name, sports)); toast(`${name.trim()} added`); setName(''); setSports([]) }}>
          <label className="min-w-[200px] flex-1">
            <span className="mb-1 block font-head text-[11px] font-bold uppercase tracking-wider text-soft">New player</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className={inputCls} />
          </label>
          <div>
            <span className="mb-1 block font-head text-[11px] font-bold uppercase tracking-wider text-soft">Sports</span>
            <div className="flex gap-1">
              {draft.sports.map((s) => {
                const on = sports.includes(s.id)
                return (
                  <button type="button" key={s.id} onClick={() => setSports(on ? sports.filter((x) => x !== s.id) : [...sports, s.id])} title={s.name} className={`grid h-9 w-9 place-items-center rounded-lg ring-1 ${on ? '' : 'opacity-40 ring-white/10'}`} style={on ? { background: `${sportColor(s.id)}40`, boxShadow: `inset 0 0 0 1px ${sportColor(s.id)}` } : undefined}>
                    <SportIcon id={s.id} className="h-4 w-4" />
                  </button>
                )
              })}
            </div>
          </div>
          <Btn type="submit" kind="primary"><UserPlus className="h-4 w-4" /> Add player</Btn>
        </form>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
          <Search className="h-4 w-4 text-soft" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players" className="w-full bg-transparent text-sm outline-none" />
        </label>
        <Btn kind={filter === 'all' ? 'ghost' : 'soft'} onClick={() => setFilter('all')}>All ({Object.keys(draft.players).length})</Btn>
        <Btn kind={filter === 'nophoto' ? 'ghost' : 'soft'} onClick={() => setFilter('nophoto')}>Missing photo ({Object.keys(draft.players).length - withPhoto})</Btn>
      </div>
      <p className="text-xs text-soft">Click a photo to upload a new one (it goes live straight away). Click a sport icon to sign the player up or take them off that sport. Names and sports are saved in your draft until you publish.</p>
      <div className="grid gap-2 xl:grid-cols-2">
        {names.map((n) => <Row key={n} name={n} />)}
      </div>
    </div>
  )
}
