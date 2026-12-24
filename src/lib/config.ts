import type { Config } from '@/types'

declare global {
  interface Window {
    getConfig?: () => Config
  }
}

let cachedConfig: Config | null = null

export function getConfig(): Config {
  if (cachedConfig) return cachedConfig
  try {
    const cfg = window.getConfig?.()
    if (!cfg) throw new Error('getConfig() not available')
    cachedConfig = cfg
    return cachedConfig
  } catch {
    return {
      API_URL: (import.meta as unknown as { env: Record<string, string> }).env.VITE_API_URL || 'http://localhost:9003/api-csa1/',
      API_WS_URL: (import.meta as unknown as { env: Record<string, string> }).env.VITE_API_WS_URL || 'http://localhost:9003/api-csa1/ws',
      ENV: ((import.meta as unknown as { env: Record<string, string> }).env.VITE_ENV as Config['ENV']) || 'dev',
      version: (import.meta as unknown as { env: Record<string, string> }).env.VITE_VERSION || '3.0.0-dev',
      sendStats: false,
    }
  }
}
