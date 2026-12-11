import { useEffect, useState } from 'react'
import type { Presence } from './presence'

// One shared poller for the whole page; components subscribe to it.
let current: Presence | null = null
const listeners = new Set<(p: Presence) => void>()
let started = false

function ensure() {
  if (started) return
  started = true
  import('./presence').then((m) => m.watchPresence((p) => { current = p; listeners.forEach((l) => l(p)) }))
}

export function usePresence() {
  const [p, set] = useState<Presence | null>(current)
  useEffect(() => {
    ensure()
    listeners.add(set)
    return () => { listeners.delete(set) }
  }, [])
  return p
}

export function markAdminPresence(v: boolean) {
  import('./presence').then((m) => m.setPresenceAdmin(v))
}
