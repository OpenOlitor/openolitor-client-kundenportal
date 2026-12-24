import type { GeschaeftsjahrStart } from '@/types'

export interface Geschaeftsjahr {
  start: Date
  end: Date
  key: string
  isCalendarYear: boolean
}

/**
 * Builds a fiscal year from its start definition.
 * A GJ lasts from start to one day before the same date next year.
 */
export function buildGeschaeftsjahr(gj: GeschaeftsjahrStart): Geschaeftsjahr {
  const jahr = typeof gj.jahr === 'string' ? parseInt(gj.jahr, 10) : gj.jahr
  const monat = gj.monat // 1-based
  const tag = gj.tag ?? 1

  const start = new Date(jahr, monat - 1, tag)
  const end = new Date(jahr + 1, monat - 1, tag)
  end.setDate(end.getDate() - 1)

  // Calendar year if starts Jan 1
  const isCalendarYear = monat === 1 && tag === 1
  const key = isCalendarYear ? String(jahr) : `${monat}/${jahr}`

  return { start, end, key, isCalendarYear }
}

/** Reverse a list of GJ starts (API returns oldest first) and return newest first. */
export function toGeschaeftsjahre(list: GeschaeftsjahrStart[]): Geschaeftsjahr[] {
  return [...list].reverse().map(buildGeschaeftsjahr)
}

/** Find the GJ interval containing the given date. */
export function findGeschaeftsjahr(list: GeschaeftsjahrStart[], date: Date): Geschaeftsjahr | undefined {
  return toGeschaeftsjahre(list).find((gj) => date >= gj.start && date <= gj.end)
}

/** Is the date in the current or a later GJ (relative to the GJ list)? */
export function isInCurrentOrLaterGJ(list: GeschaeftsjahrStart[], date: Date): boolean {
  const now = new Date()
  const currentGJ = findGeschaeftsjahr(list, now)
  if (!currentGJ) return false
  return date >= currentGJ.start
}

/** Format a GJ for dropdown display: plain year, or "dd.MM.yyyy - dd.MM.yyyy". */
export function formatGeschaeftsjahrLabel(gj: Geschaeftsjahr): string {
  if (gj.isCalendarYear) {
    return gj.key
  }
  const fmt = (d: Date) =>
    `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
  return `${fmt(gj.start)} - ${fmt(gj.end)}`
}
