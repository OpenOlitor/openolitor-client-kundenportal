import { useI18n } from '@/lib/i18n'

export function NotFoundPage() {
  const { t } = useI18n()
  return (
    <div className="max-w-md mx-auto mt-12 text-center">
      <h1 className="text-2xl font-semibold mb-2">{t('Error 404')}</h1>
      <p className="text-muted-foreground">{t('Diese Seite konnte nicht gefunden werden!')}</p>
    </div>
  )
}
