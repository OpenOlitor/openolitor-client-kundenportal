import { describe, it, expect } from 'vitest'
import {
  buildGeschaeftsjahr,
  toGeschaeftsjahre,
  findGeschaeftsjahr,
  isInCurrentOrLaterGJ,
  formatGeschaeftsjahrLabel,
} from '@/lib/geschaeftsjahr'
import type { GeschaeftsjahrStart } from '@/types'

describe('geschaeftsjahr', () => {
  it('builds calendar-year GJ with plain year key', () => {
    const gj = buildGeschaeftsjahr({ jahr: 2025, monat: 1, tag: 1 })
    expect(gj.isCalendarYear).toBe(true)
    expect(gj.key).toBe('2025')
    expect(gj.start.getFullYear()).toBe(2025)
    expect(gj.end.getFullYear()).toBe(2025)
    expect(gj.end.getMonth()).toBe(11)
    expect(gj.end.getDate()).toBe(31)
  })

  it('builds non-calendar GJ with M/YYYY key (normalised quirk #1)', () => {
    const gj = buildGeschaeftsjahr({ jahr: 2025, monat: 7, tag: 1 })
    expect(gj.isCalendarYear).toBe(false)
    expect(gj.key).toBe('7/2025')
    expect(gj.end.getFullYear()).toBe(2026)
    expect(gj.end.getMonth()).toBe(5) // June 30
    expect(gj.end.getDate()).toBe(30)
  })

  it('defaults tag to 1 when absent', () => {
    const gj = buildGeschaeftsjahr({ jahr: 2024, monat: 4 })
    expect(gj.start.getDate()).toBe(1)
  })

  it('reverses API list (oldest first → newest first)', () => {
    const list: GeschaeftsjahrStart[] = [
      { jahr: 2023, monat: 1 },
      { jahr: 2024, monat: 1 },
      { jahr: 2025, monat: 1 },
    ]
    const result = toGeschaeftsjahre(list)
    expect(result[0].key).toBe('2025')
    expect(result[2].key).toBe('2023')
  })

  it('finds the GJ containing a date', () => {
    const list: GeschaeftsjahrStart[] = [
      { jahr: 2024, monat: 1 },
      { jahr: 2025, monat: 1 },
    ]
    const gj = findGeschaeftsjahr(list, new Date(2025, 5, 15))
    expect(gj?.key).toBe('2025')
  })

  it('isInCurrentOrLaterGJ', () => {
    const list: GeschaeftsjahrStart[] = [{ jahr: new Date().getFullYear(), monat: 1 }]
    const now = new Date()
    expect(isInCurrentOrLaterGJ(list, now)).toBe(true)
    expect(isInCurrentOrLaterGJ(list, new Date(now.getFullYear() - 2, 0, 1))).toBe(false)
  })

  it('formats labels: plain year vs date range', () => {
    expect(formatGeschaeftsjahrLabel(buildGeschaeftsjahr({ jahr: 2025, monat: 1 }))).toBe('2025')
    expect(formatGeschaeftsjahrLabel(buildGeschaeftsjahr({ jahr: 2025, monat: 7 }))).toBe('01.07.2025 - 30.06.2026')
  })
})
