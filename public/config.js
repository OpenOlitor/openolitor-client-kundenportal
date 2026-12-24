/**
 * Runtime config injection (spec 02 §2.2).
 *
 * Dev/test mode: the Vite dev/preview server proxies `API_PREFIX` to the
 * backend (see vite.config.ts), so the app talks same-origin to
 * `window.location.origin + API_PREFIX + '/'` — no CORS, XSRF cookies work.
 *
 * Production: replace this file per deployment (or keep it if the static
 * host runs behind the same reverse proxy that forwards API_PREFIX).
 */
;(function () {
  var API_PREFIX = '/api-soliterre'
  var origin = window.location.origin
  var wsOrigin = origin.replace(/^http/, 'ws')

  window.getConfig = function () {
    return {
      API_URL: origin + API_PREFIX + '/',
      API_WS_URL: wsOrigin + API_PREFIX + '/ws',
      ENV: 'prod',
      version: '3.0.0-dev',
      sendStats: false,
    }
  }
})()
