import { describe, it, expect } from 'vitest'
import {
  formatCurrency,
  formatIban,
  formatTeilnehmerNummer,
  formatZeitraum,
  formatDate,
  formatDateWithWeekday,
  passwordStrength,
  buildOtpAuthUri,
  splitHtmlRemarks,
  hoistInfoRight,
  fromNow,
} from '@/lib/format'
import type { LangCode } from '@/lib/i18n'

describe('formatCurrency', () => {
  const cases: [LangCode, string][] = [
    ['de_CH', 'CHF 12.50'],
    ['de_DE', 'CHF 12.50'],
    ['en_US', 'CHF 12.50'],
    ['fr_CH', 'CHF 12.50'],
    ['fr_BE', '12.50 CHF'],
    ['es_ES', '12.50 CHF'],
  ]
  for (const [lang, expected] of cases) {
    it(`positions symbol per language ${lang}`, () => {
      expect(formatCurrency(12.5, lang, 'CHF')).toBe(expected)
    })
  }

  it('falls back to CHF for unknown currency', () => {
    expect(formatCurrency(1, 'de_CH', undefined as never)).toBe('CHF 1.00')
  })

  it('uses currency symbols (position per spec 7.9)', () => {
    expect(formatCurrency(5, 'de_DE', 'EUR')).toBe('€ 5.00')
    expect(formatCurrency(5, 'en_US', 'GBP')).toBe('£ 5.00')
    expect(formatCurrency(5, 'fr_BE', 'EUR')).toBe('5.00 €')
  })
})

describe('formatIban', () => {
  it('groups in blocks of 4', () => {
    expect(formatIban('CH9300762011623852957')).toBe('CH93 0076 2011 6238 5295 7')
  })
  it('keeps already formatted IBAN', () => {
    expect(formatIban('CH93 0076 2011 6238 5295 7')).toBe('CH93 0076 2011 6238 5295 7')
  })
})

describe('formatTeilnehmerNummer', () => {
  it('formats 9 digits as XX-YYYYYY-Z with middle leading zeros stripped', () => {
    expect(formatTeilnehmerNummer('012345678')).toBe('01-234567-8')
    expect(formatTeilnehmerNummer('010123456')).toBe('01-12345-6')
  })
  it('all-zero middle becomes 0', () => {
    expect(formatTeilnehmerNummer('010000001')).toBe('01-0-1')
  })
  it('returns empty for wrong length', () => {
    expect(formatTeilnehmerNummer('123')).toBe('')
    expect(formatTeilnehmerNummer('')).toBe('')
  })
})

describe('formatZeitraum', () => {
  it('same-day: single date with two times', () => {
    const von = new Date(2026, 0, 10, 9, 0)
    const bis = new Date(2026, 0, 10, 12, 30)
    expect(formatZeitraum(von, bis)).toBe('10.01.2026 @ 09:00 - 12:30')
  })
  it('multi-day: two dates with two times', () => {
    const von = new Date(2026, 0, 10, 9, 0)
    const bis = new Date(2026, 0, 12, 17, 0)
    expect(formatZeitraum(von, bis)).toBe('10.01.2026 @ 09:00 - 12.01.2026 @ 17:00')
  })
})

describe('date formatting', () => {
  it('formatDate dd.MM.yyyy', () => {
    expect(formatDate(new Date(2026, 0, 5))).toBe('05.01.2026')
  })
  it('formatDateWithWeekday EEE, dd.MM.yyyy', () => {
    // 2026-01-05 is a Monday
    expect(formatDateWithWeekday(new Date(2026, 0, 5), 'de-CH')).toMatch(/, 05\.01\.2026$/)
  })
  it('fromNow returns a string', () => {
    expect(typeof fromNow(new Date(Date.now() + 3600_000), 'de-CH')).toBe('string')
  })
})

describe('passwordStrength', () => {
  it('scores each rule 25 points', () => {
    expect(passwordStrength('')).toBe(0)
    expect(passwordStrength('abcdefgh')).toBe(50) // len + lower
    expect(passwordStrength('Abcdefg')).toBe(75) // + upper
    expect(passwordStrength('Abcdef1')).toBe(100) // + digit
    expect(passwordStrength('Abcdef!')).toBe(100) // + symbol
    expect(passwordStrength('Ab1')).toBe(75) // short but all classes
  })
})

describe('buildOtpAuthUri', () => {
  it('builds URI without = padding', () => {
    const uri = buildOtpAuthUri('example.org', 'user@example.org', 'ABCDEF=')
    expect(uri).toBe(
      'otpauth://totp/example.org:user@example.org?secret=ABCDEF&algorithm=SHA1&digits=6&period=30'
    )
  })
})

describe('splitHtmlRemarks', () => {
  // Legacy splits on '<div>' producing a leading empty string;
  // preview triggers when raw parts > 3, i.e. more than 2 blocks (spec 7.5).
  it('no preview for ≤ 2 blocks', () => {
    expect(splitHtmlRemarks('<div>a</div>').needsPreview).toBe(false)
    expect(splitHtmlRemarks('<div>a</div><div>b</div>').needsPreview).toBe(false)
  })
  it('preview for 3+ blocks', () => {
    expect(splitHtmlRemarks('<div>a</div><div>b</div><div>c</div>').needsPreview).toBe(true)
  })
  it('parts include the leading empty string', () => {
    const r = splitHtmlRemarks('<div>a</div><div>b</div><div>c</div><div>d</div>')
    expect(r.parts).toHaveLength(5) // '' + 4 blocks
    expect(r.parts[0]).toBe('')
  })
})

describe('hoistInfoRight', () => {
  const html = '<div id="infoLeft"><p>text</p></div><div id="infoRight"><img src="x.jpeg"></div>'

  it('moves #infoRight before #infoLeft (floats cannot rise above preceding blocks)', () => {
    const { html: out, hoisted } = hoistInfoRight(html)
    expect(hoisted).toBe(true)
    expect(out.indexOf('infoRight')).toBeLessThan(out.indexOf('infoLeft'))
    expect(out).toContain('<img src="x.jpeg">')
    expect(out).toContain('<p>text</p>')
  })

  it('is a no-op without #infoRight', () => {
    const plain = '<div id="infoLeft"><p>text</p></div>'
    expect(hoistInfoRight(plain)).toEqual({ html: plain, hoisted: false })
  })

  it('keeps nested markup of #infoRight intact', () => {
    const nested = '<div id="infoLeft"><p>t</p></div><div id="infoRight"><div><img src="y.jpeg"></div></div>'
    const { html: out, hoisted } = hoistInfoRight(nested)
    expect(hoisted).toBe(true)
    expect(out.indexOf('infoRight')).toBeLessThan(out.indexOf('infoLeft'))
    expect(out).toContain('y.jpeg')
  })
})
