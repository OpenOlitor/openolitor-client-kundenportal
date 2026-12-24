import { describe, it, expect } from 'vitest'
import { isMember, useAuthStore } from './auth'
import type { Person } from '@/types'

function person(rolle: Person['rolle'] | undefined): Person | null {
  if (rolle === null) return null
  return { id: 1, email: 'a@b.c', vorname: 'A', name: 'B', rolle: rolle as Person['rolle'] }
}

describe('isMember (guard regression: live backends may omit rolle on login person)', () => {
  it('accepts Kunde, Administrator and legacy Konsument', () => {
    expect(isMember(person('Kunde'))).toBe(true)
    expect(isMember(person('Administrator'))).toBe(true)
    expect(isMember(person('Konsument' as Person['rolle']))).toBe(true)
  })

  it('treats a missing rolle as member (session holder, backend enforces authorization)', () => {
    expect(isMember(person(undefined))).toBe(true)
  })

  it('rejects guests and null', () => {
    expect(isMember(person('Guest'))).toBe(false)
    expect(isMember(null)).toBe(false)
    expect(isMember(undefined)).toBe(false)
  })
})

describe('auth store', () => {
  it('setUser marks authenticated for non-guest roles', () => {
    const { setUser } = useAuthStore.getState()
    setUser({ id: 1, email: 'x', vorname: 'X', name: 'Y', rolle: 'Kunde' })
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    setUser({ id: 0, email: '', vorname: '', name: '', rolle: 'Guest' })
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('logout clears the session state', () => {
    const { logout, setUser } = useAuthStore.getState()
    setUser({ id: 1, email: 'x', vorname: 'X', name: 'Y', rolle: 'Kunde' })
    logout()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().user?.rolle).toBe('Guest')
  })
})
