import { create } from 'zustand'
import type { AlertItem } from '@/types'

interface AlertState {
  alerts: AlertItem[]
  addAlert: (alert: Omit<AlertItem, 'id'>) => string
  removeAlert: (id: string) => void
  removeAll: () => void
}

let idCounter = 0

export const useAlertStore = create<AlertState>((set) => ({
  alerts: [],

  addAlert: (alert) => {
    const id = `${Date.now()}-${idCounter++}`
    set((state) => ({ alerts: [...state.alerts, { ...alert, id }] }))

    if (alert.type === 'info') {
      setTimeout(() => {
        set((state) => ({ alerts: state.alerts.filter((a) => a.id !== id) }))
      }, 1000)
    } else if (alert.type === 'lighterror') {
      setTimeout(() => {
        set((state) => ({ alerts: state.alerts.filter((a) => a.id !== id) }))
      }, 3000)
    }

    return id
  },

  removeAlert: (id) => {
    set((state) => ({ alerts: state.alerts.filter((a) => a.id !== id) }))
  },

  removeAll: () => set({ alerts: [] }),
}))

export function showError(msg: string, details?: string[]) {
  return useAlertStore.getState().addAlert({ type: 'error', msg, details })
}

export function showInfo(msg: string) {
  return useAlertStore.getState().addAlert({ type: 'info', msg })
}

export function showWarning(msg: string) {
  return useAlertStore.getState().addAlert({ type: 'warning', msg })
}
