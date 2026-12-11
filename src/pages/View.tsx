import { motion } from 'framer-motion'
import { GroupTables, GroupsNote } from '../components/Groups'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clock3, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLive } from '../lib/live'
import { sportColor } from '../lib/types'
import { hasBye, matchById, possibleTeams, resolveTeam, teamPath, groupStandings, courtLabel, whenLabel } from '../lib/bracket'
import { fmt12 } from '../lib/time'
import { PageShell } from '../components/layout'
import { Avatar, SectionTitle, SportChip } from '../components/brand'
import { Bracket } from '../components/Bracket'
import { MatchCard } from '../components/match'
import { Brackets, Champions, FindMyMatches, Hero, OrderOfPlay, PlayerSchedule, Rules, OpenCard, SportPoster, SportTabs, TbaCard, TeamCard, TeamsGrid, firstMatchOf } from '../components/sections'

export function Home() {
  const { state } = useLive()
  const [filter, setFilter] = useState(() => sessionStorage.getItem('cg-tab') ?? 'ALL')
  useEffect(() => { sessionStorage.setItem('cg-tab', filter) }, [filter])
  return (
    <PageShell>
      <Hero />
      <div className="mx-auto max-w-7xl px-4">
        <div className="sticky top-[76px] z-30 -mx-4 mt-8 px-4 py-2 no-print">
          <SportTabs value={filter} onChange={setFilter} sports={state.sports} />
        </div>
        <section className="mt-10">
          <SectionTitle id="schedule" kicker="Order of play" title="Match timeline" />
          <OrderOfPlay filter={filter} />
        </section>
        <section className="mt-20">
          <div id="find" className="scroll-mt-28" />
          <FindMyMatches />
        </section>
        <section className="mt-20">
          <SectionTitle id="teams" kicker="Line-ups" title="Teams" />
          <TeamsGrid filter={filter} />
        </section>
        <section className="mt-20">
          <SectionTitle id="brackets" kicker="Knockout" title="Brackets" />
          <Brackets filter={filter} />
        </section>
        <section className="mt-20">
          <SectionTitle id="champions" kicker="Glory" title="Champions" />
          <Champions />
        </section>
        <section className="mt-20">
          <SectionTitle id="rules" kicker="How it works" title="Formats & rules" />
          <Rules />
        </section>
      </div>
    </PageShell>
  )
}

export function SportPage() {
  const { id } = useParams()
  const { state } = useLive()
  const sport = state.sports.find((s) => s.id === id)
  useEffect(() => { window.scrollTo(0, 0) }, [id])
  if (!sport) return <NotFound />
  const matches = [...sport.matches].sort((a, b) => a.start.localeCompare(b.start))
  return (
    <PageShell>
      <SportPoster sport={sport} />
      <div className="mx-auto max-w-7xl px-4">
        <div className="mt-8 flex flex-wrap gap-2 no-print">
          {state.sports.map((s) => (
            <Link key={s.id} to={`/sport/${s.id}`} className={`transition ${s.id === sport.id ? 'scale-105' : 'opacity-60 hover:opacity-100'}`}><SportChip id={s.id} name={s.name} /></Link>
          ))}
        </div>
        {sport.open ? (
          <section className="mt-12"><OpenCard sport={sport} /></section>
        ) : (<>
        {sport.matches.some((m) => m.group) && (
          <section className="mt-12">
            <SectionTitle kicker={sport.name} title="Group stage" />
            <GroupsNote />
            <GroupTables sport={sport} />
          </section>
        )}
        <section className="mt-12">
          <SectionTitle kicker={sport.name} title={sport.matches.some((m) => m.group) ? 'Knockout stage' : 'Knockout bracket'} />
          <div className="glass rounded-3xl p-4 sm:p-6"><Bracket sport={sport} /></div>
        </section>
        <section className="mt-16">
          <SectionTitle kicker={`${sport.name} · ${sport.courts.join(', ')}`} title="Order of play" />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {matches.map((m) => <MatchCard key={m.id} sport={sport} m={m} />)}
          </div>
        </section>
        <section className="mt-16">
          <SectionTitle kicker={sport.name} title="Teams" />
          {sport.tba ? <TbaCard sport={sport} /> : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sport.teams.map((t, i) => <TeamCard key={t.id} sport={sport} teamId={t.id} index={i} />)}
            </div>
          )}
        </section>
        </>)}
      </div>
    </PageShell>
  )
}

export function TeamPage() {
  const { sportId, teamId } = useParams()
  const { state } = useLive()
  const sport = state.sports.find((s) => s.id === sportId)
  const team = sport?.teams.find((t) => t.id === teamId)
  useEffect(() => { window.scrollTo(0, 0) }, [teamId])
  if (!sport || !team) return <NotFound />
  const color = sportColor(sport.id)
  const path = teamPath(sport, team.id)
  const mm = matchById(sport)
  const groupOut = (() => {
    const g = sport.matches.find((m) => m.group && (m.sideA?.ref === team.id || m.sideB?.ref === team.id))?.group
    if (!g) return null
    const st = groupStandings(sport, g)
    return st.complete && st.rows.findIndex((r) => r.teamId === team.id) >= 2 ? { round: `Group ${g}` } : null
  })()
  // a team that lost its semi-final still plays for 3rd place: no "out" badge until that is decided
  const third = path.find((m) => m.round === '3rd place' && m.winner)
  const thirdPlace = third ? (resolveTeam(sport, third.winner === 'A' ? third.sideA : third.sideB, mm) === team.id ? '3rd place' : '4th place') : null
  const stillToPlay = path.some((m) => !m.winner && !m.group)
  const eliminated = groupOut ?? (thirdPlace || stillToPlay ? null : path.find((m) => !m.group && m.winner && possibleTeams(sport, m.winner === 'A' ? m.sideB : m.sideA, mm).includes(team.id) && possibleTeams(sport, m.winner === 'A' ? m.sideB : m.sideA, mm).length === 1))
  const first = firstMatchOf(sport, team.id)
  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 pt-6">
        <Link to={`/sport/${sport.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-soft hover:text-white"><ArrowLeft className="h-4 w-4" /> {sport.name}</Link>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-strong relative mt-4 overflow-hidden rounded-3xl p-6 sm:p-10">
          <span className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full opacity-30 blur-3xl" style={{ background: color }} />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
            <motion.div initial={{ rotate: -10, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }} className="grid h-36 w-32 shrink-0 place-items-center rounded-2xl bg-brand text-ground shadow-[0_20px_40px_-14px_rgba(245,140,69,.9)]">
              <div className="text-center leading-none">
                <div className="font-head text-sm font-extrabold tracking-[0.25em]">TEAM</div>
                <div className="font-display text-7xl">{team.id.split('-').pop()}</div>
              </div>
            </motion.div>
            <div className="min-w-0">
              <SportChip id={sport.id} name={sport.name} />
              <h1 className="mt-2 font-display text-5xl uppercase leading-none sm:text-6xl">{team.name}</h1>
              <div className="mt-3 flex flex-wrap gap-2 text-sm text-soft">
                {first && <span className="inline-flex items-center gap-1"><Clock3 className="h-4 w-4" /> First match {whenLabel(first)}</span>}
                {first && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" /> {courtLabel(first)}</span>}
                {hasBye(sport, team.id) && <span className="rounded-full bg-white/10 px-2 font-bold">Bye to {first?.round}</span>}
                {thirdPlace && <span className="rounded-full bg-brand/20 px-2 font-bold text-brand">Finished {thirdPlace}</span>}
                {eliminated && <span className="rounded-full bg-white/10 px-2 font-bold">Out in {eliminated.round}</span>}
              </div>
            </div>
          </div>
          <div className="relative mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {team.players.map((p, i) => (
              <Link key={p} to={`/player/${encodeURIComponent(p)}`} className="glass glass-hover flex items-center gap-4 rounded-2xl p-4">
                <Avatar name={p} photo={state.players[p]?.photo} size={64} color={color} />
                <div>
                  <div className="font-head text-lg font-extrabold">{p}</div>
                  <div className="text-xs text-soft">{state.players[p]?.title ?? (i === 0 ? 'Captain' : 'Player')}</div>
                </div>
              </Link>
            ))}
          </div>
        </motion.div>
        <section className="mt-14">
          <SectionTitle kicker="Road to the final" title="Path through the bracket" />
          <div className="glass rounded-3xl p-4 sm:p-6"><Bracket sport={sport} focusTeam={team.id} /></div>
          <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {path.map((m) => <MatchCard key={m.id} sport={sport} m={m} />)}
          </div>
        </section>
      </div>
    </PageShell>
  )
}

export function PlayerPage() {
  const { name = '' } = useParams()
  const decoded = decodeURIComponent(name)
  const { state } = useLive()
  useEffect(() => { window.scrollTo(0, 0) }, [decoded])
  if (!state.players[decoded]) return <NotFound />
  return (
    <PageShell>
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-soft hover:text-white"><ArrowLeft className="h-4 w-4" /> All matches</Link>
        <p className="mt-6 font-head text-xs font-extrabold uppercase tracking-[0.3em] text-brand">My matches</p>
        <div className="glass-strong mt-3 rounded-3xl p-5 sm:p-8"><PlayerSchedule name={decoded} /></div>
      </div>
    </PageShell>
  )
}

export function NotFound() {
  return (
    <PageShell>
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="font-display text-7xl">404</div>
        <p className="mt-2 text-soft">That page is not on the scoreboard.</p>
        <Link to="/" className="mt-6 inline-flex rounded-xl bg-brand px-4 py-2 font-head font-bold text-ground">Back to the view</Link>
      </div>
    </PageShell>
  )
}
