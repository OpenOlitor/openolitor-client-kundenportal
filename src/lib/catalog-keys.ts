import type { LangCode } from './i18n'

// Raw catalogs resolved eagerly at test time via Vite glob (mirrors i18n.ts loading)
const modules = import.meta.glob<{ default: Record<string, string> }>('./../i18n/*.json', {
  eager: true,
})

export const CATALOGS_RAW: Record<string, Record<string, string>> = {}
for (const [path, mod] of Object.entries(modules as Record<string, { default: Record<string, string> }>)) {
  const match = path.match(/([a-z]{2}_[A-Z]{2})\.json$/)
  if (match) {
    CATALOGS_RAW[match[1]] = mod.default
  }
}

export const LANG_CODES = Object.keys(CATALOGS_RAW) as LangCode[]

export const CATALOG_KEYS: Record<string, Set<string>> = Object.fromEntries(
  Object.entries(CATALOGS_RAW).map(([lang, catalog]) => [lang, new Set(Object.keys(catalog))])
)
