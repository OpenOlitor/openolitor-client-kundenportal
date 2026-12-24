import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { get } from './api'
import { getConfig } from './config'
import { useAuthStore } from './auth'
import type { Projekt, ServerInfo } from '@/types'

interface ProjectContextValue {
  projekt: Projekt | null
  serverInfo: ServerInfo | null
  logoUrl: string
}

const ProjectContext = createContext<ProjectContextValue>({
  projekt: null,
  serverInfo: null,
  logoUrl: '',
})

export function useProjekt(): Projekt | null {
  return useContext(ProjectContext).projekt
}

export function useServerInfo(): ServerInfo | null {
  return useContext(ProjectContext).serverInfo
}

export function useLogoUrl(): string {
  return useContext(ProjectContext).logoUrl
}

/**
 * Resolves the project (open variant for guests, auth variant for members),
 * injects project branding CSS, and fetches server info once.
 */
export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projekt, setProjekt] = useState<Projekt | null>(null)
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null)
  const config = getConfig()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [logoUrl, setLogoUrl] = useState('')

  // Resolve project: open variant for guests, authenticated variant for members.
  // The auth endpoint on live backends (2.6.x) is the bare `kundenportal/projekt`
  // route — `kundenportal/projekt/:id` returns 405 there, so try it only as a
  // documented fallback (spec 04).
  useEffect(() => {
    let cancelled = false
    async function resolve() {
      const fetchOpen = () => get<Projekt>('open/projekt')
      const fetchAuth = async (): Promise<Projekt> => {
        try {
          return await get<Projekt>('kundenportal/projekt')
        } catch {
          return get<Projekt>('kundenportal/projekt/1')
        }
      }
      try {
        const p = await (isAuthenticated ? fetchAuth() : fetchOpen())
        if (!cancelled) setProjekt(p)
      } catch {
        // open variant also failed (e.g. network) — keep null, UI falls back
        try {
          const p = await fetchOpen()
          if (!cancelled) setProjekt(p)
        } catch {
          // project stays null; UI falls back to defaults
        }
      }
    }
    resolve()
    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  // Server info (footer tooltip) — no trailing slash: backend 2.6.x returns 405 for `staticInfo/`
  useEffect(() => {
    get<ServerInfo>('status/staticInfo')
      .then(setServerInfo)
      .catch(() => setServerInfo(null))
  }, [])

  // Branding CSS injection (once)
  useEffect(() => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = `${config.API_URL}ressource/style/kundenportal`
    document.head.appendChild(link)

    // Additive patch for the project stylesheet (proposed to soliterre for the
    // backend config — see README "Projekt-Stylesheet"). Mirrored here so the
    // rendering is correct even before the backend adopts it; the rules are
    // identical, so once adopted nothing changes. Safe no-ops for the legacy
    // AngularJS portal (which never sets <html class="dark">). The desktop
    // block deliberately lifts the stylesheet's `float: left; width: 60%` on
    // #infoLeft so the text runs full width and WRAPS AROUND the right-floated
    // image (better than the production 60/40 column lock); this block comes
    // later in the DOM, so it wins the equal-specificity tie.
    const style = document.createElement('style')
    style.textContent = `
#infoRight img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}
#infoLeft {
  overflow-wrap: break-word;
}
#infoRight {
  margin-top: 16px;
}
#infoLeft h1,
#infoLeft h2 {
  margin-bottom: 0.5rem;
}
@media (min-width: 830px) {
  #infoLeft {
    float: none;
    width: auto;
    padding-right: 0;
  }
  #infoRight {
    float: right;
    margin: 2px 0 12px 20px;
  }
}
.dark #infoLeft {
  color: inherit;
}
`
    document.head.appendChild(style)

    return () => {
      document.head.removeChild(link)
      document.head.removeChild(style)
    }
  }, [config.API_URL])

  // Logo (binary PNG); onError handled by consumer fallback
  useEffect(() => {
    setLogoUrl(`${config.API_URL}open/projekt/1/logo`)
  }, [config.API_URL])

  return <ProjectContext.Provider value={{ projekt, serverInfo, logoUrl }}>{children}</ProjectContext.Provider>
}
