/**
 * Keeps long-open screens (the TV, phones left on the page) on the newest deployed version:
 * every few minutes it fetches index.html and, if the main script changed, reloads.
 * The admin console is never reloaded automatically.
 */
const CHECK_MS = 180_000

function currentScript() {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')
  return el ? new URL(el.src, location.href).pathname : null
}

export function startAutoUpdate() {
  const mine = currentScript()
  if (!mine || import.meta.env.DEV) return
  const check = async () => {
    if (location.hash.startsWith('#/admin')) return
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}index.html?v=${Date.now()}`, { cache: 'no-store' })
      const html = await res.text()
      const m = html.match(/<script[^>]+type="module"[^>]+src="([^"]+\/assets\/[^"]+\.js)"/)
      if (!m) return
      const latest = new URL(m[1], location.href).pathname
      if (latest !== mine) location.reload()
    } catch { /* offline: try later */ }
  }
  setInterval(check, CHECK_MS)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
}
