import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// ---------------------------------------------------------------------------
// API proxy (test environment)
//
// Routes all API calls through the active frontend (dev/preview server) to a
// given OpenOlitor backend — same-origin for the browser, so no CORS and
// XSRF cookies work out of the box.
//
//   VITE_PROXY_TARGET  backend origin        (default: https://soliterre.openolitor.ch)
//   VITE_PROXY_PREFIX  path prefix to mount  (default: /api-soliterre)
//
//   e.g. target a different instance:
//   VITE_PROXY_TARGET=https://demo.openolitor.ch VITE_PROXY_PREFIX=/api-demo npm run dev
// ---------------------------------------------------------------------------
const proxyTarget = process.env.VITE_PROXY_TARGET || 'https://soliterre.openolitor.ch'
const proxyPrefix = process.env.VITE_PROXY_PREFIX || '/api-soliterre'

const proxy = {
  [proxyPrefix]: {
    target: proxyTarget,
    changeOrigin: true,
    ws: true, // WebSocket (…/ws) upgrade requests
    cookieDomainRewrite: 'localhost', // keep backend Set-Cookie usable on localhost
    // pass the tenant path verbatim (prefix == tenant path on the backend)
  },
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy,
  },
  preview: {
    port: 4173,
    proxy,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
  define: {
    __BUILD_NR__: JSON.stringify(process.env.BUILD_NR || 'dev'),
  },
})
