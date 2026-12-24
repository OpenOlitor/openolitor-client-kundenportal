import type { Zeitraum } from '@/types'

export interface ZeitraumRange {
  from: Date | null
  to: Date | null
}

function startOfDay(d: Date): Date {
  const c = new Date(d)
  c.setHours(0, 0, 0, 0)
  return c
}

function endOfDay(d: Date): Date {
  const c = new Date(d)
  c.setHours(23, 59, 59, 999)
  return c
}

/**
 * Period filter ranges (spec 7.2 — binding):
 * D = Ab Heute | d = Nur Heute | w = Diese Woche | M = Diesen Monat | V = Vergangene
 */
export function zeitraumRange(z: Zeitraum | string | undefined, now = new Date()): ZeitraumRange {
  switch (z) {
    case 'D': // Ab Heute
      return { from: startOfDay(now), to: null }
    case 'd': // Nur Heute
      return { from: startOfDay(now), to: endOfDay(now) }
    case 'w': {
      // Diese Woche — week starts on Monday (locale de)
      const from = startOfDay(now)
      const day = from.getDay() // 0=Sun
      const diffToMonday = day === 0 ? -6 : 1 - day
      from.setDate(from.getDate() + diffToMonday)
      const to = endOfDay(from)
      to.setDate(to.getDate() + 6)
      return { from, to }
    }
    case 'M': {
      // Diesen Monat
      const from = startOfDay(now)
      from.setDate(1)
      const to = endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0))
      return { from, to }
    }
    case 'V': // Vergangene — before today
      return { from: null, to: new Date(startOfDay(now).getTime() - 1) }
    default:
      return { from: null, to: null }
  }
}

/** Client-side filter on zeitVon per the range semantics. */
export function filterByZeitraum<T extends { zeitVon: Date | string }>(
  items: T[],
  zeitraum: Zeitraum | string | undefined,
  now = new Date()
): T[] {
  const { from, to } = zeitraumRange(zeitraum, now)
  return items.filter((item) => {
    const d = new Date(item.zeitVon)
    if (from && d < from) return false
    if (to && d > to) return false
    return true
  })
}
