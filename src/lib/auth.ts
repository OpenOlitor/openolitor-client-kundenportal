import { create } from 'zustand'
import Cookies from 'js-cookie'
import { get } from './api'
import type { Person } from '@/types'

interface AuthState {
  user: Person | null
  isLoading: boolean
  isAuthenticated: boolean
  setUser: (user: Person | null) => void
  logout: () => void
  resolveSession: () => Promise<void>
}

const GUEST: Person = { id: 0, email: '', vorname: '', name: '', rolle: 'Guest' }

/**
 * Member authorization (spec 05 §5.2).
 *
 * Lenient by design: the login response's `person` may omit `rolle` entirely
 * (observed on backend 2.6.x), and legacy roles include 'Konsument'. Whoever
 * holds a valid session and is not explicitly a Guest gets member access —
 * fine-grained authorization is enforced by the backend anyway.
 */
export function isMember(user: Person | null | undefined): boolean {
  return !!user && user.rolle !== 'Guest'
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  setUser: (user) => {
    set({ user, isAuthenticated: !!user && user.rolle !== 'Guest' })
  },

  logout: () => {
    Cookies.remove('XSRF-TOKEN')
    set({ user: GUEST, isAuthenticated: false })
  },

  resolveSession: async () => {
    const token = Cookies.get('XSRF-TOKEN')
    if (!token) {
      set({ user: GUEST, isLoading: false, isAuthenticated: false })
      return
    }
    try {
      const response = await get<{ user: Person }>('auth/user')
      const person = response.user
      set({ user: person, isLoading: false, isAuthenticated: person.rolle !== 'Guest' })
    } catch {
      Cookies.remove('XSRF-TOKEN')
      set({ user: GUEST, isLoading: false, isAuthenticated: false })
    }
  },
}))
