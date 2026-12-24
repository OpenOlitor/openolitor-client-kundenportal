import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Globe } from 'lucide-react'
import { useI18n, LANGUAGES } from '@/lib/i18n'
import { useLogoUrl, useProjekt } from '@/lib/project'

/**
 * Header of the standalone public page (spec 3.13): project branding on the
 * left, language chooser on the right. Same look as the app navbar, but
 * sticky (no fixed-position offset management for the page content) and
 * without any authenticated-only elements.
 */
export function PublicHeader() {
  const { t, lang, setLang } = useI18n()
  const projekt = useProjekt()
  const logoUrl = useLogoUrl()
  const [logoFailed, setLogoFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // close the language dropdown on outside clicks
  useEffect(() => {
    if (!open) return
    function onDown(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  return (
    <header className="sticky top-0 z-50 bg-[#651f1f] text-white shadow">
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
          <span className="font-medium">{projekt?.bezeichnung}</span>
        </Link>

        <div className="relative" ref={ref}>
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-1.5 rounded p-2 hover:bg-white/10"
            aria-label={t('Sprache')}
            aria-haspopup="menu"
            aria-expanded={open}
          >
            <Globe className="h-5 w-5" />
            <span className="hidden text-sm sm:inline">{lang}</span>
          </button>
          {open && (
            <div className="absolute right-0 z-50 mt-2 w-48 rounded-md border bg-popover py-1 text-foreground shadow-lg">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    setLang(l.code)
                    setOpen(false)
                  }}
                >
                  {l.label}
                  {lang === l.code && <Check className="h-3 w-3" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
