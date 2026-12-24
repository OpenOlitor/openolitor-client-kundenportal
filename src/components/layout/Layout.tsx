import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { post } from '@/lib/api'
import { getConfig } from '@/lib/config'
import { useAuthStore } from '@/lib/auth'
import { useI18n, type LangCode } from '@/lib/i18n'
import { useWsStore } from '@/lib/websocket'
import { useProjekt, useServerInfo, useLogoUrl } from '@/lib/project'
import { showInfo, showError } from '@/lib/alerts'
import { ErrorOverlay } from '@/components/ErrorOverlay'
import {
  Bell,
  Menu,
  Wifi,
  WifiOff,
  User,
  Settings,
  LogOut,
  Globe,
  Check,
  Info,
} from 'lucide-react'

const LANGUAGES: { code: LangCode; label: string }[] = [
  { code: 'de_CH', label: 'Deutsch (CH)' },
  { code: 'de_DE', label: 'Deutsch (DE)' },
  { code: 'de_DO', label: 'Deutsch (Dollinger)' },
  { code: 'en_US', label: 'English' },
  { code: 'fr_CH', label: 'Français (Suisse)' },
  { code: 'fr_BE', label: 'Français (Belgique)' },
  { code: 'es_ES', label: 'Castellano' },
  { code: 'cs_CZ', label: 'Čeština' },
  { code: 'hu_HU', label: 'Magyar' },
]

function LanguageMenu({ onNavigate }: { onNavigate: () => void }) {
  const { lang, setLang, t } = useI18n()
  return (
    <>
      <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase">{t('Sprache')}</div>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-accent"
          onClick={() => {
            setLang(l.code)
            onNavigate()
          }}
        >
          {l.label}
          {lang === l.code && <Check className="h-3 w-3" />}
        </button>
      ))}
    </>
  )
}

function MessageBell() {
  const projekt = useProjekt()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  // Outside click closes (spec 3.1.1)
  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  if (!isAuthenticated || !projekt?.messageForMembers) return null

  return (
    <div className="relative" ref={ref}>
      <button
        className="rounded p-2 hover:bg-white/10"
        title={t('Mitteilungen')}
        aria-label={t('Mitteilungen')}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell className="h-5 w-5" />
      </button>
      {open && (
        <div
          className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-md border bg-popover p-4 text-sm text-foreground shadow-lg"
          dangerouslySetInnerHTML={{ __html: projekt.messageForMembers }}
        />
      )}
    </div>
  )
}

function useContactPermissionToggle() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const { t } = useI18n()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: () => post(`kundenportal/personContactVisibility/${user?.id}`),
    onMutate: () => {
      if (user) setUser({ ...user, contactPermission: !user.contactPermission })
    },
    onSuccess: () => {
      showInfo(t('This person contact information will not be available for other users'))
    },
    onError: (e) => {
      showError(t('Changing the contact information permission failed: {{status}}: {{statusText}}', {
        status: 'Error',
        statusText: (e as Error).message,
      }))
      // revert on failure
      if (user) setUser({ ...user, contactPermission: !user.contactPermission })
    },
    onSettled: () => navigate(0),
  })
}

function ContactPermissionToggle({ onNavigate }: { onNavigate: () => void }) {
  const user = useAuthStore((s) => s.user)
  const { t } = useI18n()
  const toggle = useContactPermissionToggle()

  if (!user || user.rolle === 'Guest') return null

  return (
    <button
      className="block w-full px-4 py-2 text-left text-sm hover:bg-accent"
      onClick={() => {
        toggle.mutate()
        onNavigate()
      }}
    >
      {user.contactPermission ? t('Kontakt nicht standardmäßig freigeben') : t('Kontakt standardmässig freigeben')}
    </button>
  )
}

function Navbar() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const projekt = useProjekt()
  const logoUrl = useLogoUrl()
  const navigate = useNavigate()
  const { t } = useI18n()
  const [menuOpen, setMenuOpen] = useState(false)
  const [langOpen, setLangOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)

  const loggedIn = !!user && user.rolle !== 'Guest'

  function closeAll() {
    setMenuOpen(false)
    setLangOpen(false)
    setUserOpen(false)
  }

  return (
    <nav className="fixed left-0 right-0 top-0 z-50 bg-[#651f1f] text-white shadow">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          {logoFailed ? (
            <img src="/images/f4c99c1a.favicon_32.png" alt="" className="h-8 w-auto" />
          ) : (
            <img
              src={logoUrl}
              alt={projekt?.bezeichnung ?? 'OpenOlitor'}
              className="h-8 w-auto"
              onError={() => setLogoFailed(true)}
            />
          )}
          {/* Mobile shows only the project name; desktop the full product label */}
          <span className="font-medium md:hidden">{projekt?.bezeichnung}</span>
          <span className="hidden font-medium md:inline">
            OpenOlitor Mitgliederportal: {projekt?.bezeichnung}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <MessageBell />

          {loggedIn && (
            <div className="relative">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="rounded p-2 hover:bg-white/10"
                aria-label={t('Menü')}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Menu className="h-5 w-5" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-50 mt-2 w-64 rounded-md border bg-popover py-1 text-foreground shadow-lg">
                  <div className="px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">{t('Navigation')}</div>
                  <a href="#abos" className="block px-4 py-2 text-sm hover:bg-accent" onClick={closeAll}>
                    {t('Deine Abos')}
                  </a>
                  <a href="#rechnungen" className="block px-4 py-2 text-sm hover:bg-accent" onClick={closeAll}>
                    {t('Deine Rechnungen')}
                  </a>
                  <a href="#arbeitseinsaetze" className="block px-4 py-2 text-sm hover:bg-accent" onClick={closeAll}>
                    {t('Gebuchte Arbeitseinsätze')}
                  </a>
                  <a href="#arbeitsangebote" className="block px-4 py-2 text-sm hover:bg-accent" onClick={closeAll}>
                    {t('Mitarbeit planen')}
                  </a>
                  <hr className="my-1" />
                  <ContactPermissionToggle onNavigate={closeAll} />
                  {/* Language + user live in their own desktop dropdowns — only
                      duplicate them here on mobile, where those are hidden. */}
                  <div className="md:hidden">
                    <hr className="my-1" />
                    <LanguageMenu onNavigate={closeAll} />
                    {user && (
                      <>
                        <hr className="my-1" />
                        <div className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground">
                          <User className="h-4 w-4" />
                          <span>
                            {user.vorname} {user.name}
                          </span>
                        </div>
                        <Link
                          to="/login_settings"
                          className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-accent"
                          onClick={closeAll}
                        >
                          <Settings className="h-4 w-4" />
                          {t('Einstellungen')}
                        </Link>
                        <button
                          className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-destructive hover:bg-accent"
                          onClick={() => {
                            closeAll()
                            logout()
                            navigate('/logout')
                          }}
                        >
                          <LogOut className="h-4 w-4" />
                          {t('Abmelden')}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {loggedIn && (
            <div className="relative hidden md:block">
              <button
                onClick={() => setLangOpen(!langOpen)}
                className="rounded p-2 hover:bg-white/10"
                aria-label={t('Sprache')}
              >
                <Globe className="h-5 w-5" />
              </button>
              {langOpen && (
                <div className="absolute right-0 z-50 mt-2 w-48 rounded-md border bg-popover py-1 text-foreground shadow-lg">
                  <LanguageMenu onNavigate={closeAll} />
                </div>
              )}
            </div>
          )}

          {loggedIn && user && (
            <div className="relative hidden md:block">
              <button
                onClick={() => setUserOpen(!userOpen)}
                className="flex items-center gap-1 rounded px-3 py-1.5 text-sm hover:bg-white/10"
                aria-haspopup="menu"
                aria-expanded={userOpen}
              >
                <User className="h-4 w-4" />
                <span>
                  {user.vorname} {user.name}
                </span>
              </button>
              {userOpen && (
                <div className="absolute right-0 z-50 mt-2 w-48 rounded-md border bg-popover py-1 text-foreground shadow-lg">
                  <Link
                    to="/login_settings"
                    className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-accent"
                    onClick={closeAll}
                  >
                    <Settings className="h-4 w-4" />
                    {t('Einstellungen')}
                  </Link>
                  <hr className="my-1" />
                  <button
                    className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-destructive hover:bg-accent"
                    onClick={() => {
                      closeAll()
                      logout()
                      navigate('/logout')
                    }}
                  >
                    <LogOut className="h-4 w-4" />
                    {t('Abmelden')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {(menuOpen || langOpen || userOpen) && (
        <div
          className="fixed inset-0 z-40"
          onClick={closeAll}
          aria-hidden="true"
        />
      )}
    </nav>
  )
}

function ConnectionBanner() {
  const showBanner = useWsStore((s) => s.showBanner)
  const { t } = useI18n()
  if (!showBanner) return null
  return (
    <div role="alert" className="bg-red-600 px-4 py-2 text-center text-sm text-white">
      {t('Das Backend steht im Moment nicht zur Verfügung. Bitte besuchen Sie uns später wieder.')}
    </div>
  )
}

function Footer() {
  const connected = useWsStore((s) => s.connected)
  const closeReason = useWsStore((s) => s.closeReason)
  const serverInfo = useServerInfo()
  const config = getConfig()
  const { t } = useI18n()
  const [tipOpen, setTipOpen] = useState(false)

  // Auto-close after 3 s (spec 3.1.4)
  useEffect(() => {
    if (!tipOpen) return
    const id = setTimeout(() => setTipOpen(false), 3000)
    return () => clearTimeout(id)
  }, [tipOpen])

  return (
    <footer className="border-t bg-muted px-4 py-3 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        <a href="https://openolitor.org" target="_blank" rel="noopener noreferrer" className="hover:underline">
          openolitor.org
        </a>
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              className="rounded p-1 hover:bg-accent"
              aria-label={t('Version')}
              onClick={() => setTipOpen((o) => !o)}
            >
              <Info className="h-4 w-4" />
            </button>
            {tipOpen && (
              <div className="absolute bottom-full right-0 z-50 mb-2 w-64 rounded-md border bg-popover p-2 text-xs text-foreground shadow-lg">
                Version: UI {config.version} #{__BUILD_NR__} · WS {serverInfo?.version ?? '—'} #
                {serverInfo?.buildNr ?? '—'} · ENV {config.ENV}
              </div>
            )}
          </div>
          <span title={connected ? t('Verbunden') : closeReason || t('Nicht verbunden')}>
            {connected ? (
              <Wifi className="h-4 w-4 text-green-600" />
            ) : (
              <WifiOff className="h-4 w-4 text-gray-400" />
            )}
          </span>
        </div>
      </div>
    </footer>
  )
}

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30 pt-14">
      <Navbar />
      <ConnectionBanner />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <ErrorOverlay />
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

