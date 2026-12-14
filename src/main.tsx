import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { startAutoUpdate } from './lib/autoUpdate'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

startAutoUpdate()

// A page left open across a deploy asks for code files the new deploy removed: reload once to get the new ones.
window.addEventListener('vite:preloadError', (e) => {
  e.preventDefault()
  const key = 'cg-reloaded-for-update'
  if (sessionStorage.getItem(key)) return
  sessionStorage.setItem(key, '1')
  location.reload()
})
window.setTimeout(() => sessionStorage.removeItem('cg-reloaded-for-update'), 30_000)
