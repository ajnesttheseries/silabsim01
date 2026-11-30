/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Writes dist/sw.js from sw-template.js with every built file listed, so the whole lab works offline after one visit. */
function offlineServiceWorker(): Plugin {
  return {
    name: 'si-lab-offline-sw',
    apply: 'build',
    writeBundle(options) {
      const dir = options.dir ?? 'dist'
      const files: string[] = []
      const walk = (d: string) => {
        for (const f of readdirSync(d)) {
          const p = join(d, f)
          if (statSync(p).isDirectory()) walk(p)
          else files.push(relative(dir, p).split(sep).join('/'))
        }
      }
      walk(dir)
      const list = ['./', ...files.filter((f) => f !== 'sw.js' && !f.startsWith('.') && !f.startsWith('firmware/')).sort().map((f) => `./${f}`)]
      const version = createHash('sha256').update(list.join('\n')).digest('hex').slice(0, 12)
      const sw = readFileSync('sw-template.js', 'utf8').replace('__VERSION__', version).replace('__PRECACHE__', JSON.stringify(list))
      writeFileSync(join(dir, 'sw.js'), sw)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineServiceWorker()],
  // relative asset paths: the same build works at a domain root (Vercel, Netlify)
  // and under a sub-path such as GitHub Pages (/silabsim01/)
  base: './',
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (/[\\/](three|@react-three|postprocessing|three-stdlib|camera-controls|maath)[\\/]/.test(id)) return 'vendor-3d'
            if (/[\\/](recharts|d3-|victory|decimal\.js)/.test(id)) return 'vendor-charts'
          }
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
