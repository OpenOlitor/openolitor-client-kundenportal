import { useI18n } from '@/lib/i18n'

export function ForbiddenPage() {
  const { t } = useI18n()
  return (
    <div className="max-w-md mx-auto mt-12 text-center">
      <h1 className="text-2xl font-semibold mb-2">{t('Zugriff verweigert')}</h1>
      <p className="text-muted-foreground">{t('Der Zugriff auf diese Ressource wurde verweigert.')}</p>
    </div>
  )
}
