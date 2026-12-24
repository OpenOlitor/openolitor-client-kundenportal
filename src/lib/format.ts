import type { Waehrung } from '@/types'
import type { LangCode } from './i18n'

const CURRENCY_SYMBOLS: Record<Waehrung, string> = {
  CHF: 'CHF',
  EUR: '€',
  USD: '$',
  GBP: '£',
  CAD: '$',
}

/** Languages where the currency symbol goes BEFORE the amount. */
const SYMBOL_BEFORE = ['en_US', 'de_DE', 'fr_CH', 'de_CH']

export function currencySymbol(waehrung: Waehrung | undefined): string {
  if (!waehrung || !(waehrung in CURRENCY_SYMBOLS)) return CURRENCY_SYMBOLS.CHF
  return CURRENCY_SYMBOLS[waehrung]
}

/**
 * ooCurrency: 2 decimals, symbol position depends on language.
 * Unknown currency falls back to CHF.
 */
export function formatCurrency(value: number, lang: LangCode, waehrung?: Waehrung, showTag = true): string {
  const symbol = currencySymbol(waehrung)
  const formatted = value.toFixed(2)
  if (!showTag) return formatted
  return SYMBOL_BEFORE.includes(lang) ? `${symbol} ${formatted}` : `${formatted} ${symbol}`
}

/** Locale-aware number formatting (e.g. CH thousands apostrophe). */
export function formatNumber(value: number, lang: LangCode): string {
  return new Intl.NumberFormat(lang.replace('_', '-')).format(value)
}

/** dd.MM.yyyy */
export function formatDate(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d
  return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`
}

/** EEE, dd.MM.yyyy (weekday short) */
export function formatDateWithWeekday(d: Date | string, locale = 'de-CH'): string {
  const date = typeof d === 'string' ? new Date(d) : d
  const weekday = date.toLocaleDateString(locale, { weekday: 'short' })
  return `${weekday}, ${formatDate(date)}`
}

/** dd.MM.yyyy @ HH:mm - HH:mm (same-day) or dd.MM.yyyy @ HH:mm - dd.MM.yyyy @ HH:mm */
export function formatZeitraum(von: Date | string, bis: Date | string): string {
  const v = typeof von === 'string' ? new Date(von) : von
  const b = typeof bis === 'string' ? new Date(bis) : bis
  const sameDay = formatDate(v) === formatDate(b)
  const time = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (sameDay) {
    return `${formatDate(v)} @ ${time(v)} - ${time(b)}`
  }
  return `${formatDate(v)} @ ${time(v)} - ${formatDate(b)} @ ${time(b)}`
}

/** HH:mm */
export function formatTime(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** Group IBAN in blocks of 4: CHxx xxxx … */
export function formatIban(iban: string): string {
  return iban.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim()
}

/** teilnehmerNummer (9 digits) → XX-YYYYYY-Z (middle without leading zeros, all-zero middle → 0). Empty if length ≠ 9. */
export function formatTeilnehmerNummer(nr: string): string {
  if (nr.length !== 9) return ''
  const first = nr.slice(0, 2)
  const middle = nr.slice(2, 8).replace(/^0+/, '') || '0'
  const last = nr.slice(8)
  return `${first}-${middle}-${last}`
}

/** Relative time (fromNow equivalent) — coarse granularity. */
export function fromNow(date: Date, locale = 'de-CH'): string {
  const diffMs = date.getTime() - Date.now()
  const abs = Math.abs(diffMs)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (abs < 60_000) return rtf.format(Math.round(diffMs / 1000), 'second')
  if (abs < 3_600_000) return rtf.format(Math.round(diffMs / 60_000), 'minute')
  if (abs < 86_400_000) return rtf.format(Math.round(diffMs / 3_600_000), 'hour')
  if (abs < 2_592_000_000) return rtf.format(Math.round(diffMs / 86_400_000), 'day')
  if (abs < 31_536_000_000) return rtf.format(Math.round(diffMs / 2_592_000_000), 'month')
  return rtf.format(Math.round(diffMs / 31_536_000_000), 'year')
}

/** Split HTML remarks on <div> blocks; >3 parts → preview (first two) + expandable. */
export function splitHtmlRemarks(html: string): { parts: string[]; needsPreview: boolean } {
  const parts = html.split('<div>')
  return { parts, needsPreview: parts.length > 3 }
}

/**
 * Backend remarks use the infoLeft (text) / infoRight (image) convention with
 * infoLeft FIRST in the DOM. A float can never rise above a preceding block,
 * so for the text to wrap around the image the image block must come first.
 * Moves #infoRight before #infoLeft (the project patch floats it right on
 * desktop); reports whether a hoist happened. No-op without #infoRight.
 */
export function hoistInfoRight(html: string): { html: string; hoisted: boolean } {
  if (!html.includes('id="infoRight"')) return { html, hoisted: false }
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const right = doc.getElementById('infoRight')
    if (!right || !doc.body.firstChild) return { html, hoisted: false }
    doc.body.insertBefore(right, doc.body.firstChild)
    return { html: doc.body.innerHTML, hoisted: true }
  } catch {
    return { html, hoisted: false }
  }
}

/** Password strength 0–100: length ≥ 6, lower, upper, digit-or-symbol. */
export function passwordStrength(pw: string): number {
  if (!pw) return 0
  let s = 0
  if (pw.length >= 6) s += 25
  if (/[a-z]/.test(pw)) s += 25
  if (/[A-Z]/.test(pw)) s += 25
  if (/[^a-zA-Z]/.test(pw)) s += 25
  return s
}

/** Build the otpauth:// URI for QR enrolment (strip '=' padding from secret). */
export function buildOtpAuthUri(hostname: string, email: string, base32Secret: string): string {
  const secret = base32Secret.replace(/=/g, '')
  return `otpauth://totp/${hostname}:${email}?secret=${secret}&algorithm=SHA1&digits=6&period=30`
}
