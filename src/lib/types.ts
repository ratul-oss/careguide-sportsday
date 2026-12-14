/**
 * team: a fixed team · winnerOf / loserOf: the winner / loser of another match ·
 * group: the team finishing `pos` (1 = winner, 2 = runner-up) in group `ref`
 */
export type SideRef = { type: 'team' | 'winnerOf' | 'loserOf' | 'group'; ref: string; pos?: number } | null

export interface EventInfo {
  name: string
  date: string // YYYY-MM-DD
  timezone: string
  venue: string
  dayStart: string
  firstMatch: string
  dayEnd: string
  closing: string
  minGapMinutes: number
  /** the event is over: every link shows the "That's a wrap" page until an admin reopens the site */
  closed?: boolean
}

export interface Team {
  id: string
  name: string
  players: string[] // player names (the player key)
  locked?: boolean
  order?: number
}

export interface Match {
  id: string
  round: string
  sideA: SideRef
  sideB: SideRef
  court: string
  start: string // HH:MM
  end: string
  winner: 'A' | 'B' | null
  score: string | null
  pinned?: boolean
  group?: string // group-stage matches: the group letter ("A")
  no?: number // fixture number (M1, M2, ...) used to keep the published play order
  /** public view only (not stored): the sport plays in order, and this match is on court now */
  seq?: boolean
  onCourt?: boolean
  /** public view only: the court is free but some players are on court in this other sport */
  waitFor?: string
}

export interface Sport {
  id: string
  name: string
  venue: string
  format: string
  teamType: 'doubles' | 'squad'
  matchMinutes: number
  courts: string[]
  teams: Team[]
  matches: Match[]
  order?: number
  tba?: boolean // teams not decided yet: the public site shows "To be announced"
  open?: boolean // "open for all": no teams or knockout, anyone can turn up and play
  referee?: string // shown on the sport's poster and rules card
  sequential?: boolean // no clock times: matches are played one after another in fixture order (Match 1, 2, ...)
}

export interface Player {
  name: string // unique key
  photo?: string // relative path (players/x.jpg) or data: URL uploaded by an admin
  sports?: string[] // sport ids the player signed up for (their pool)
  title?: string // optional job title shown under the name, e.g. "Country Manager"
}

export interface AppState {
  event: EventInfo
  sports: Sport[]
  players: Record<string, Player>
}

export const ROUND_ORDER = ['Group stage', 'Round 1', 'Round of 16', 'Quarter-final', 'Semi-final', '3rd place', 'Final']
export const roundIndex = (r: string) => {
  const i = ROUND_ORDER.indexOf(r)
  return i < 0 ? 0 : i
}

export const SPORT_COLORS: Record<string, string> = {
  BD: '#2F9E6E',
  TT: '#D9475F',
  BL: '#7B5CC4',
  CR: '#1F86C9',
  FS: '#F58C45',
}
export const sportColor = (id: string) => SPORT_COLORS[id] ?? '#F58C45'
