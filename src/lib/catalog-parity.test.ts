import { describe, it, expect } from 'vitest'
import { CATALOG_KEYS, CATALOGS_RAW, LANG_CODES } from './catalog-keys'

const BASE = 'de_CH'

describe('i18n catalog parity', () => {
  it('exposes exactly the 9 supported languages', () => {
    expect(LANG_CODES).toHaveLength(9)
  })

  it('source catalog de_CH is non-empty', () => {
    expect(CATALOG_KEYS[BASE].size).toBeGreaterThan(150)
  })

  for (const lang of LANG_CODES) {
    if (lang === BASE) continue
    it(`${lang} has the same key set as ${BASE} (no missing, no extra)`, () => {
      const base = CATALOG_KEYS[BASE]
      const other = CATALOG_KEYS[lang]
      const missing = [...base].filter((k) => !other.has(k))
      const extra = [...other].filter((k) => !base.has(k))
      expect(missing, `${lang} missing keys: ${missing.join(', ')}`).toEqual([])
      expect(extra, `${lang} extra keys: ${extra.join(', ')}`).toEqual([])
    })
  }

  it('all catalog values are non-empty strings', () => {
    for (const lang of LANG_CODES) {
      for (const [key, value] of Object.entries(CATALOGS_RAW[lang])) {
        expect(typeof value, `${lang}/${key}`).toBe('string')
        expect(value.length, `${lang}/${key}`).toBeGreaterThan(0)
      }
    }
  })

  it('de_DO keeps the documented vocabulary variant (Abo→Anteil, Korb→Anteil, Produkt→Lebensmittel)', () => {
    expect(CATALOGS_RAW['de_DO']['Abo']).toBe('Anteil')
    expect(CATALOGS_RAW['de_DO']['Der aktuelle Korb']).toBe('Der aktuelle Anteil')
    expect(CATALOGS_RAW['de_DO']['Produkt']).toBe('Lebensmittel')
    // Depot unchanged in de_DO
    expect(CATALOGS_RAW['de_DO']['Depot:']).toBe('Depot:')
  })

  it('de_DE uses documented overrides (Depot→Abholstation, Preis→Beitrag)', () => {
    expect(CATALOGS_RAW['de_DE']['Depot:']).toBe('Abholstation:')
    expect(CATALOGS_RAW['de_DE']['Preis']).toBe('Beitrag')
  })
})
