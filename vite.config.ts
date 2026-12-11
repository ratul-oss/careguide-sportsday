import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages serves the site at /<repo-name>/. Override with VITE_BASE if the repo is renamed.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/careguide-sportsday/',
  plugins: [react(), tailwindcss()],
})
