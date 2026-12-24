import { useI18n } from '@/lib/i18n'
import { useAlertStore as useAlertStoreReal } from '@/lib/alerts'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ErrorOverlay() {
  const alerts = useAlertStoreReal((s) => s.alerts)
  const removeAlert = useAlertStoreReal((s) => s.removeAlert)
  const { t } = useI18n()

  if (alerts.length === 0) return null

  return (
    <div className="space-y-2 mb-4">
      {alerts.map((alert) => {
        const variant = alert.type === 'error' || alert.type === 'lighterror' ? 'danger' : alert.type
        const colors =
          variant === 'danger'
            ? 'bg-red-50 text-red-900 border-red-200'
            : variant === 'warning'
              ? 'bg-amber-50 text-amber-900 border-amber-200'
              : 'bg-blue-50 text-blue-900 border-blue-200'
        return (
          <div
            key={alert.id}
            className={cn(
              'rounded-md border px-4 py-3 text-sm flex items-start justify-between',
              colors
            )}
          >
            <div>
              <p>{t(alert.msg)}</p>
              {alert.details && (
                <ul className="mt-1 list-disc list-inside">
                  {alert.details.map((d, i) => (
                    <li key={i}>{t(d)}</li>
                  ))}
                </ul>
              )}
            </div>
            <button
              onClick={() => removeAlert(alert.id)}
              className="ml-2 -mr-1 p-1 rounded hover:bg-black/5"
              aria-label={t('Schliessen')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
