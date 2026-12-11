/**
 * Keeps long-open screens (the TV, phones left on the page) on the newest deployed version:
 * every few minutes it fetches index.html and, if the main script changed, reloads.
 * The admin console reloads only while in the background, otherwise it shows a Reload button.
 */
const CHECK_MS = 180_000

function currentScript() {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')
  return el ? new URL(el.src, location.href).pathname : null
}

export function startAutoUpdate() {
  const mine = currentScript()
  if (!mine || import.meta.env.DEV) return
  let pending = false
  const banner = () => {
    if (document.getElementById('cg-update')) return
    const el = document.createElement('div')
    el.id = 'cg-update'
    el.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9999;display:flex;gap:12px;align-items:center;padding:12px 18px;border-radius:16px;background:#F58C45;color:#fff;font:600 14px Inter,system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.45)'
    el.innerHTML = 'A newer version of the admin is ready. <button style="background:#fff;color:#0b1530;border-radius:10px;padding:6px 14px;font-weight:800">Reload</button>'
    el.querySelector('button')!.onclick = () => location.reload()
    document.body.append(el)
  }
  const apply = () => {
    // Public pages reload straight away. The admin reloads when in the background
    // (drafts are saved within a second); in front of an admin it asks first.
    if (!location.hash.startsWith('#/admin') || document.visibilityState === 'hidden') location.reload()
    else banner()
  }
  const check = async () => {
    if (pending) return apply()
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}index.html?v=${Date.now()}`, { cache: 'no-store' })
      const html = await res.text()
      const m = html.match(/<script[^>]+type="module"[^>]+src="([^"]+\/assets\/[^"]+\.js)"/)
      if (!m) return
      const latest = new URL(m[1], location.href).pathname
      if (latest !== mine) { pending = true; apply() }
    } catch { /* offline: try later */ }
  }
  setInterval(check, CHECK_MS)
  document.addEventListener('visibilitychange', () => { if (pending && document.visibilityState === 'hidden') apply(); else if (document.visibilityState === 'visible') check() })
}
