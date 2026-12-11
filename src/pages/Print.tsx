import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { allMatches, useLive } from '../lib/live'
import { sideLabel, shortId, roundLabel, courtLabel, whenLabel } from '../lib/bracket'
import { fmt12, longDate } from '../lib/time'
import { LogoTile, SportChip } from '../components/brand'
import { Bracket } from '../components/Bracket'

/** A4 landscape print view: order of play + every bracket. "Save as PDF" in the print dialog. */
export function PrintView() {
  const { state } = useLive()
  useEffect(() => {
    const t = setTimeout(() => window.print(), 1200)
    return () => clearTimeout(t)
  }, [])
  const flat = allMatches(state)
  return (
    <div className="print-root mx-auto max-w-[1100px] p-6">
      <div className="no-print mb-4 flex gap-2">
        <Link to="/admin" className="inline-flex items-center gap-2 rounded-xl bg-white/8 px-3 py-2 text-sm font-bold"><ArrowLeft className="h-4 w-4" /> Back</Link>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-brand px-3 py-2 text-sm font-bold text-ground"><Printer className="h-4 w-4" /> Print / Save PDF</button>
      </div>
      <section className="print-page">
        <header className="mb-4 flex items-center gap-4">
          <LogoTile size={64} />
          <div>
            <div className="font-head text-xs font-extrabold uppercase tracking-[0.3em] text-brand">{state.event.name}</div>
            <div className="font-display text-4xl uppercase">Order of play</div>
            <div className="text-sm text-soft">{longDate(state.event.date)} · {state.event.venue}</div>
          </div>
        </header>
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="text-left font-head uppercase tracking-wider text-brand">
              <th className="py-1">Time</th><th>Sport</th><th>Court</th><th>Match</th><th>Side A</th><th>Side B</th><th>Result</th>
            </tr>
          </thead>
          <tbody>
            {flat.map(({ sport, m }) => {
              const a = sideLabel(sport, m.sideA)
              const b = sideLabel(sport, m.sideB)
              const fmt = (l: typeof a) => (l.team ? (sport.teamType === 'doubles' ? `${l.team.name} ${l.team.players.join(' & ')}` : l.team.name) : l.label)
              return (
                <tr key={m.id} className="border-t border-white/10">
                  <td className="py-1 font-bold">{whenLabel(m, sport)}</td><td>{sport.name}</td><td>{courtLabel(m, sport)}</td><td>{roundLabel(m)} · {shortId(m.id)}</td>
                  <td className={m.winner === 'A' ? 'font-bold text-brand' : ''}>{fmt(a)}</td>
                  <td className={m.winner === 'B' ? 'font-bold text-brand' : ''}>{fmt(b)}</td>
                  <td>{m.score ?? ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
      {state.sports.map((s) => (
        <section key={s.id} className="print-page mt-10">
          <div className="mb-3 flex items-center gap-3">
            <LogoTile size={44} />
            <div className="font-display text-3xl uppercase">{s.name} bracket</div>
            <SportChip id={s.id} name={s.format} />
          </div>
          <Bracket sport={s} fit={{ w: 1040, h: 620 }} />
        </section>
      ))}
    </div>
  )
}
