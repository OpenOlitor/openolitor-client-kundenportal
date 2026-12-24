import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { post } from '@/lib/api'
import { useAuthStore } from '@/lib/auth'
import { wsLogout } from '@/lib/websocket'
import { showInfo } from '@/lib/alerts'
import { useI18n } from '@/lib/i18n'

export function LogoutPage() {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)
  const user = useAuthStore((s) => s.user)
  const { t } = useI18n()

  useEffect(() => {
    async function doLogout() {
      try {
        await post('auth/logout')
      } catch {
        // ignore
      }
      logout()
      wsLogout()
      if (user && user.rolle !== 'Guest') {
        showInfo(t('Aufwiedersehen {{vorname}} {{name}}', { vorname: user.vorname, name: user.name }))
      }
      setTimeout(() => {
        navigate('/login')
      }, 1000)
    }
    doLogout()
  }, [logout, navigate, user, t])

  return (
    <div className="max-w-md mx-auto mt-12 text-center">
      <p className="text-lg">{t('Wird abgemeldet…')}</p>
    </div>
  )
}
