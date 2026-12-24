import { useEffect } from 'react'
import { getConfig } from '@/lib/config'

declare global {
  interface Window {
    _paq?: unknown[][]
  }
}

/**
 * Optional Piwik/Matomo tracking (spec 09 §9.8), gated by config.sendStats.
 */
export function Analytics() {
  useEffect(() => {
    const config = getConfig()
    if (!config.sendStats) return

    window._paq = window._paq || []
    window._paq.push(['trackPageView'])
    window._paq.push(['enableLinkTracking'])

    const u = 'https://stats.openolitor.ch/'
    window._paq.push(['setTrackerUrl', `${u}piwik.php`])
    window._paq.push(['setSiteId', '32'])

    const d = document
    const g = d.createElement('script')
    g.type = 'text/javascript'
    g.async = true
    g.defer = true
    g.src = `${u}piwik.js`
    const s = d.getElementsByTagName('script')[0]
    s.parentNode?.insertBefore(g, s)
  }, [])

  return null
}
