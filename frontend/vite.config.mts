import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8')
)

// Dev-only proxy: lets `pnpm dev` talk to a backend running on localhost:3033
// with the default settings (server address = window.location.hostname,
// port = window.location.port). Harmless in builds, unused in production.
const backend = process.env.BACKEND_URL ?? 'http://127.0.0.1:3033'

const proxyTargets = [
  '/api',
  '/status',
  '/filebrowser',
  '/subscriptions',
  '/pipelines',
  '/log',
]

export default defineConfig(() => {
  return {
    plugins: [
      react(),
    ],
    base: '',
    define: {
      // injected at build time, see src/env.d.ts
      __APP_VERSION__: JSON.stringify(version),
    },
    build: {
      emptyOutDir: true,
    },
    server: {
      proxy: {
        ...Object.fromEntries(proxyTargets.map(p => [p, { target: backend, changeOrigin: true }])),
        '/rpc': { target: backend, changeOrigin: true },
      },
    },
  }
})
