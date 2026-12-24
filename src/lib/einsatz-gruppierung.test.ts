import { describe, it, expect } from 'vitest'
import { groupEinsaetze, deadlinePassed } from '@/lib/einsatz-gruppierung'
import type { Arbeitseinsatz } from '@/types'

function row(overrides: Partial<Arbeitseinsatz>): Arbeitseinsatz {
  return {
    id: 1,
    arbeitsangebotId: 100,
    personId: 1,
    personName: 'Alice',
    email: 'alice@example.org',
    kundeId: 1,
    anzahlPersonen: 1,
    contactPermission: false,
    zeitVon: new Date(2026, 5, 10, 9, 0),
    zeitBis: new Date(2026, 5, 10, 12, 0),
    arbeitsangebotTitel: 'Ernte',
    arbeitsangebotStatus: 'Aktiv',
    arbeitsangebot: { anzahlEingeschriebene: 2 },
    ...overrides,
  }
}

describe('groupEinsaetze', () => {
  it('groups rows by arbeitsangebotId', () => {
    const rows = [
      row({ id: 1, personId: 1 }),
      row({ id: 2, personId: 2, personName: 'Bob', email: 'bob@example.org' }),
    ]
    const grouped = groupEinsaetze(rows, 1)
    expect(grouped).toHaveLength(1)
    expect(grouped[0].ownRegistration?.id).toBe(1)
    expect(grouped[0].coworkers).toEqual([{ name: 'Bob', email: 'bob@example.org' }])
    expect(grouped[0].anzahlEingeschriebene).toBe(2)
  })

  it('creates separate groups for different offers', () => {
    const rows = [row({ id: 1, arbeitsangebotId: 100 }), row({ id: 2, arbeitsangebotId: 200 })]
    const grouped = groupEinsaetze(rows, 1)
    expect(grouped).toHaveLength(2)
  })

  it('sorts by zeitVon ascending', () => {
    const rows = [
      row({ id: 1, arbeitsangebotId: 200, zeitVon: new Date(2026, 5, 20) }),
      row({ id: 2, arbeitsangebotId: 100, zeitVon: new Date(2026, 5, 10) }),
    ]
    const grouped = groupEinsaetze(rows, 1)
    expect(grouped[0].arbeitsangebotId).toBe(100)
    expect(grouped[1].arbeitsangebotId).toBe(200)
  })

  it('falls back to anzahlEingeschriebene 0 when offer object missing', () => {
    const r = row({ arbeitsangebot: undefined })
    const grouped = groupEinsaetze([r], 1)
    expect(grouped[0].anzahlEingeschriebene).toBe(0)
  })

  it('without current user id, all rows become coworkers of the first', () => {
    const rows = [row({ id: 1 }), row({ id: 2, personId: 2, personName: 'Bob' })]
    const grouped = groupEinsaetze(rows)
    expect(grouped[0].ownRegistration).toBeNull()
    expect(grouped[0].coworkers).toHaveLength(2)
  })
})

describe('deadlinePassed (spec 7.7)', () => {
  const now = new Date(2026, 5, 10, 15, 0) // June 10 15:00

  it('deadline not passed when zeitBis ≥ tomorrow 00:00', () => {
    expect(deadlinePassed(new Date(2026, 5, 11, 0, 0), now)).toBe(false)
    expect(deadlinePassed(new Date(2026, 5, 11, 10, 0), now)).toBe(false)
  })

  it('deadline passed when zeitBis < tomorrow 00:00', () => {
    expect(deadlinePassed(new Date(2026, 5, 10, 23, 59), now)).toBe(true)
    expect(deadlinePassed(new Date(2026, 5, 9, 12, 0), now)).toBe(true)
  })
})
