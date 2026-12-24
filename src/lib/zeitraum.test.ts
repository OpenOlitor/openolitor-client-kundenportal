import { describe, it, expect } from 'vitest'
import { zeitraumRange, filterByZeitraum } from '@/lib/zeitraum'
import type { Zeitraum } from '@/types'

// Fixed "now" for deterministic tests: 2026-01-14 (Wednesday) 12:00
const NOW = new Date(2026, 0, 14, 12, 0, 0)

function d(day: number, hour = 12): Date {
  return new Date(2026, 0, day, hour, 0, 0)
}

describe('zeitraumRange', () => {
  it('D (Ab Heute): from today 00:00, unbounded', () => {
    const r = zeitraumRange('D', NOW)
    expect(r.from).toEqual(new Date(2026, 0, 14, 0, 0, 0, 0))
    expect(r.to).toBeNull()
  })

  it('d (Nur Heute): today only', () => {
    const r = zeitraumRange('d', NOW)
    expect(r.from).toEqual(new Date(2026, 0, 14, 0, 0, 0, 0))
    expect(r.to).toEqual(new Date(2026, 0, 14, 23, 59, 59, 999))
  })

  it('w (Diese Woche): Monday–Sunday', () => {
    const r = zeitraumRange('w', NOW)
    expect(r.from).toEqual(new Date(2026, 0, 12, 0, 0, 0, 0)) // Monday
    expect(r.to).toEqual(new Date(2026, 0, 18, 23, 59, 59, 999)) // Sunday
  })

  it('M (Diesen Monat): month bounds', () => {
    const r = zeitraumRange('M', NOW)
    expect(r.from).toEqual(new Date(2026, 0, 1, 0, 0, 0, 0))
    expect(r.to).toEqual(new Date(2026, 0, 31, 23, 59, 59, 999))
  })

  it('V (Vergangene): before today', () => {
    const r = zeitraumRange('V', NOW)
    expect(r.from).toBeNull()
    expect(r.to).toEqual(new Date(new Date(2026, 0, 14, 0, 0, 0, 0).getTime() - 1))
  })

  it('unknown: no filter', () => {
    const r = zeitraumRange(undefined, NOW)
    expect(r.from).toBeNull()
    expect(r.to).toBeNull()
  })
})

describe('filterByZeitraum', () => {
  // NOW = Wed 2026-01-14; week = Mon 12 – Sun 18
  const items = [
    { id: 1, zeitVon: d(10) }, // past, same month
    { id: 2, zeitVon: d(14, 9) }, // today morning
    { id: 3, zeitVon: d(14, 15) }, // today afternoon
    { id: 4, zeitVon: d(16) }, // this week (Fri)
    { id: 5, zeitVon: d(25) }, // later this month, next week
    { id: 6, zeitVon: d(5, 2) }, // past, same month
  ]

  it('Ab Heute includes today and future', () => {
    const ids = filterByZeitraum(items, 'D' as Zeitraum, NOW).map((x) => x.id)
    expect(ids).toEqual([2, 3, 4, 5])
  })

  it('Nur Heute includes only today', () => {
    const ids = filterByZeitraum(items, 'd' as Zeitraum, NOW).map((x) => x.id)
    expect(ids).toEqual([2, 3])
  })

  it('Diese Woche includes Mon–Sun (Jan 25 is next week)', () => {
    const ids = filterByZeitraum(items, 'w' as Zeitraum, NOW).map((x) => x.id)
    expect(ids).toEqual([2, 3, 4])
  })

  it('Diesen Monat includes whole month (incl. earlier days)', () => {
    const ids = filterByZeitraum(items, 'M' as Zeitraum, NOW).map((x) => x.id)
    expect(ids).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('Vergangene excludes today and future', () => {
    const ids = filterByZeitraum(items, 'V' as Zeitraum, NOW).map((x) => x.id)
    expect(ids).toEqual([1, 6])
  })
})
