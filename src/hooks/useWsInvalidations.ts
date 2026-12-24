import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { onWsEvent } from '@/lib/websocket'
import { useAuthStore } from '@/lib/auth'

/**
 * Bridges WebSocket entity events to TanStack Query invalidations.
 * - Abwesenheit events where data.aboId matches → invalidate abos
 * - Arbeitseinsatz events where data.personId is the current user → invalidate work lists
 * - Projekt events → invalidate projekt
 */
export function useWsInvalidations() {
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    const unsubscribe = onWsEvent((event) => {      switch (event.type) {
        case 'EntityCreated':
        case 'EntityModified':
        case 'EntityDeleted': {
          const data = event.data as Record<string, unknown> | undefined
          if (event.entity === 'Abwesenheit' && data && typeof data.aboId !== 'undefined') {
            queryClient.invalidateQueries({ queryKey: ['abos'] })
          } else if (
            event.entity === 'Arbeitseinsatz' &&
            data &&
            typeof data.personId !== 'undefined' &&
            user &&
            data.personId === user.id
          ) {
            queryClient.invalidateQueries({ queryKey: ['arbeitseinsaetze'] })
            queryClient.invalidateQueries({ queryKey: ['arbeitsangebote'] })
          } else if (event.entity === 'Projekt') {
            queryClient.invalidateQueries({ queryKey: ['projekt'] })
          }
          break
        }
        default:
          // Unknown event types are ignored by consumers
          break
      }
    })
    return unsubscribe
  }, [queryClient, user])
}
