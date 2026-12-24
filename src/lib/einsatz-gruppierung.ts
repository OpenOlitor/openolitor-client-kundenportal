import type { Arbeitseinsatz } from '@/types'

export interface GroupedEinsatz {
  arbeitsangebotId: number
  arbeitsangebotTitel: string
  arbeitsangebotStatus: string
  zeitVon: Date
  zeitBis: Date
  anzahlEingeschriebene: number
  ownRegistration: Arbeitseinsatz | null
  coworkers: { name: string; email: string }[]
}

/**
 * Group API rows (one per person per offer) by arbeitsangebotId (spec 3.8 / 7.7).
 * The current user's row supplies the editable data; other rows supply coworkers.
 */
export function groupEinsaetze(
  list: Arbeitseinsatz[],
  currentPersonId?: number
): GroupedEinsatz[] {
  const map = new Map<number, GroupedEinsatz>()
  for (const item of list) {
    const existing = map.get(item.arbeitsangebotId)
    const isOwn = currentPersonId !== undefined && item.personId === currentPersonId
    if (existing) {
      if (isOwn) {
        existing.ownRegistration = item
      } else {
        existing.coworkers.push({ name: item.personName, email: item.email })
      }
    } else {
      map.set(item.arbeitsangebotId, {
        arbeitsangebotId: item.arbeitsangebotId,
        arbeitsangebotTitel: item.arbeitsangebotTitel,
        arbeitsangebotStatus: item.arbeitsangebotStatus,
        zeitVon: item.zeitVon,
        zeitBis: item.zeitBis,
        anzahlEingeschriebene: item.arbeitsangebot?.anzahlEingeschriebene ?? 0,
        ownRegistration: isOwn ? item : null,
        coworkers: isOwn ? [] : [{ name: item.personName, email: item.email }],
      })
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.zeitVon).getTime() - new Date(b.zeitVon).getTime()
  )
}

/** Deadline rule (spec 7.7): quit/edit allowed only if zeitBis ≥ tomorrow 00:00. */
export function deadlinePassed(zeitBis: Date | string, now = new Date()): boolean {
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  return new Date(zeitBis) < tomorrow
}
