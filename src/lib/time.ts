export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
export const fromMin = (min: number) => {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
/** "06:10" -> "6:10 AM" */
export const fmt12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const ap = h >= 12 ? 'PM' : 'AM'
  const hh = h % 12 === 0 ? 12 : h % 12
  return `${hh}:${String(m).padStart(2, '0')} ${ap}`
}
export const fmtShort = (hhmm: string) => fmt12(hhmm).replace(' ', ' ')

/** UTC offset in minutes of a timezone at a given instant (e.g. Asia/Dhaka -> 360). */
export function tzOffsetMinutes(tz: string, at = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(at)
    const g = (t: string) => Number(parts.find((p) => p.type === t)?.value)
    const asUtc = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second'))
    return Math.round((asUtc - at.getTime()) / 60000)
  } catch {
    return 360
  }
}

/** Absolute timestamp (ms) for a wall-clock time on the event date in the event timezone. */
export function eventInstant(date: string, hhmm: string, tz: string) {
  const [y, mo, d] = date.split('-').map(Number)
  const naive = Date.UTC(y, mo - 1, d, 0, toMin(hhmm))
  return naive - tzOffsetMinutes(tz, new Date(naive)) * 60000
}

/**
 * Demo clock: open the site with ?at=08:15 (before the #) to preview the page as if it
 * were that time on event day. Useful for checking LIVE badges before the day.
 */
export function demoNow(date: string, tz: string): number | null {
  if (typeof window === 'undefined') return null
  const at = new URLSearchParams(window.location.search).get('at')
  if (!at || !/^\d{1,2}:\d{2}$/.test(at)) return null
  return eventInstant(date, at, tz)
}

export type Phase = 'before' | 'live' | 'after'

export interface Clock {
  now: number
  /** minutes since midnight in the event timezone, only meaningful on event day */
  minuteOfDay: number
  isEventDay: boolean
  phase: Phase
}

export function computeClock(now: number, ev: { date: string; timezone: string; dayStart: string; dayEnd: string }): Clock {
  const start = eventInstant(ev.date, ev.dayStart, ev.timezone)
  const end = eventInstant(ev.date, ev.dayEnd, ev.timezone)
  const midnight = eventInstant(ev.date, '00:00', ev.timezone)
  const minuteOfDay = (now - midnight) / 60000
  const isEventDay = minuteOfDay >= 0 && minuteOfDay < 24 * 60
  const phase: Phase = now < start ? 'before' : now < end ? 'live' : 'after'
  return { now, minuteOfDay, isEventDay, phase }
}

export function humanDuration(ms: number) {
  const m = Math.max(0, Math.round(ms / 60000))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h < 24) return r ? `${h} h ${r} min` : `${h} h`
  const d = Math.floor(h / 24)
  return `${d} day${d > 1 ? 's' : ''} ${h % 24} h`
}

export const longDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  })
}
