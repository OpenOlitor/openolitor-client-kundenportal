import { useEffect, useState } from 'react'
import { useProjekt } from '@/lib/project'
import { useAuthStore } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const SESSION_KEY = 'welcomeMessageShown'

/**
 * Shows the project's welcomeMessage2 once per session after login (spec 03 §3.2).
 */
export function WelcomeDialog() {
  const projekt = useProjekt()
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { t } = useI18n()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!isAuthenticated || !projekt?.welcomeMessage2) return
    if (sessionStorage.getItem(SESSION_KEY)) return
    sessionStorage.setItem(SESSION_KEY, '1')
    setOpen(true)
  }, [isAuthenticated, projekt?.welcomeMessage2])

  if (!projekt?.welcomeMessage2) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('Willkommen')} {user?.vorname} {user?.name}
          </DialogTitle>
          <DialogDescription asChild>
            <div dangerouslySetInnerHTML={{ __html: projekt.welcomeMessage2 }} />
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => setOpen(false)}>{t('OK')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
