import Cookies from 'js-cookie'
import { create } from 'zustand'
import type { Waehrung } from '@/types'

export type LangCode = 'de_CH' | 'de_DE' | 'de_DO' | 'en_US' | 'fr_CH' | 'fr_BE' | 'es_ES' | 'cs_CZ' | 'hu_HU'

/** UI languages with display labels (used by all language choosers). */
export const LANGUAGES: { code: LangCode; label: string }[] = [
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

interface I18nState {
  lang: LangCode
  setLang: (lang: LangCode) => void
  t: (key: string, params?: Record<string, string | number>) => string
  date: (d: Date | string, fmt?: 'short' | 'medium' | 'long') => string
  currency: (value: number, waehrung?: Waehrung) => string
}

const CATALOG: Record<LangCode, Record<string, string>> = {
  de_CH: {},
  de_DE: {},
  de_DO: {},
  en_US: {},
  fr_CH: {},
  fr_BE: {},
  es_ES: {},
  cs_CZ: {},
  hu_HU: {},
}

function loadCatalogs() {
  const modules = import.meta.glob<{ default: Record<string, string> }>('@/i18n/*.json', { eager: true })
  for (const [path, mod] of Object.entries(modules as Record<string, { default: Record<string, string> }>)) {
    const match = path.match(/([a-z]{2}_[A-Z]{2})\.json$/)
    if (match) {
      CATALOG[match[1] as LangCode] = mod.default
    }
  }
}
loadCatalogs()

function detectLang(): LangCode {
  const cookie = Cookies.get('activeLang')
  if (cookie && cookie in CATALOG) return cookie as LangCode

  const nav = navigator.language || (navigator as unknown as { userLanguage?: string }).userLanguage || 'en'
  const map: Record<string, LangCode> = {
    'de-CH': 'de_CH', 'de-DE': 'de_DE', 'de-DO': 'de_DO',
    'fr-BE': 'fr_BE', 'fr-CH': 'fr_CH', 'fr': 'fr_CH',
    'de': 'de_DE', 'en': 'en_US', 'es': 'es_ES', 'cs': 'cs_CZ', 'hu': 'hu_HU',
  }
  for (const [prefix, code] of Object.entries(map)) {
    if (nav.startsWith(prefix)) return code
  }
  return 'en_US'
}

export const useI18n = create<I18nState>((set, get) => ({
  lang: detectLang(),

  setLang: (lang) => {
    Cookies.set('activeLang', lang, { expires: 3650 })
    set({ lang })
  },

  t: (key, params) => {
    const catalog = CATALOG[get().lang]
    let text = catalog?.[key] || key
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`{{${k}}}`, 'g'), String(v))
      }
    }
    return text
  },

  date: (d, fmt = 'medium') => {
    const date = typeof d === 'string' ? new Date(d) : d
    const formatter = new Intl.DateTimeFormat(get().lang.replace('_', '-'), {
      day: '2-digit',
      month: '2-digit',
      year: fmt === 'short' ? undefined : 'numeric',
    })
    if (fmt === 'short') {
      return date.toLocaleDateString(get().lang.replace('_', '-'), { weekday: 'short', day: '2-digit', month: '2-digit' })
    }
    return formatter.format(date)
  },

  currency: (value, waehrung) => {
    const wsPos = ['en_US', 'de_DE', 'fr_CH', 'de_CH']
    const symbol = waehrung === 'EUR' ? '€' : waehrung === 'GBP' ? '£' : waehrung === 'USD' || waehrung === 'CAD' ? '$' : 'CHF'
    const formatted = value.toFixed(2)
    if (wsPos.includes(get().lang)) {
      return `${symbol} ${formatted}`
    }
    return `${formatted} ${symbol}`
  },
}))

export function translate(key: string) {
  return useI18n.getState().t(key)
}
