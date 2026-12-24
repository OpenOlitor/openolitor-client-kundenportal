import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { get } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { formatDate } from '@/lib/format'
import type { Lieferplanung } from '@/types'
import { HtmlRemarks } from '@/components/HtmlRemarks'
import { ProductTable } from '@/components/ProductTable'
import { PublicHeader } from '@/components/PublicHeader'
import { Button } from '@/components/ui/button'
import { ChevronDown } from 'lucide-react'

export function PublicLieferplanungenPage() {
  const { t } = useI18n()
  const [visibleCount, setVisibleCount] = useState(1)

  const { data: planungen, isLoading } = useQuery({
    queryKey: ['lastlieferplanungen'],
    queryFn: () => get<Lieferplanung[]>('open/lastlieferplanungen'),
  })

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <PublicHeader />
        <div className="p-8 text-center">{t('Wird geladen…')}</div>
      </div>
    )
  }

  if (!planungen || planungen.length === 0) {
    return (
      <div className="min-h-screen">
        <PublicHeader />
        <div className="p-8 text-center text-muted-foreground">
          {t('Es wurden noch keine Lieferplanungen abgeschlossen.')}
        </div>
      </div>
    )
  }

  const visible = planungen.slice(0, visibleCount)

  return (
    <div className="min-h-screen">
      <PublicHeader />
      <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
        <h1 className="text-2xl font-semibold">{t('Lieferplanungen')}</h1>

      {visible.map((plan) => {
        const allSameDate =
          plan.lieferungen.length > 0 &&
          plan.lieferungen.every(
            (l) => formatDate(l.datum) === formatDate(plan.lieferungen[0].datum)
          )
        const sharedDate = allSameDate ? plan.lieferungen[0].datum : null

        return (
          <div key={plan.id} className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-medium">
              {t('Lieferung #{{id}}: Inhalt der Körbe', { id: plan.id })}
              {sharedDate && ` ${t('vom')} ${formatDate(sharedDate)}`}
            </h2>

            {plan.bemerkungen && (
              <HtmlRemarks
                html={plan.bemerkungen}
                className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
              />
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[...plan.lieferungen]
                .sort((a, b) => a.abotypBeschrieb.localeCompare(b.abotypBeschrieb))
                .map((lieferung) => (
                  <div key={lieferung.id} className="overflow-hidden rounded-md border">
                    <div
                      className="px-4 py-2 font-medium"
                      style={{ backgroundColor: lieferung.abotyp?.farbCode || 'rgba(0,0,0,0.04)' }}
                    >
                      {lieferung.abotypBeschrieb}
                    </div>
                    {!sharedDate && (
                      <div className="border-b px-4 py-1 text-xs text-muted-foreground">
                        {formatDate(lieferung.datum)}
                      </div>
                    )}
                    <div className="p-3">
                      {lieferung.lieferpositionen.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{t('Keine Produkte')}</p>
                      ) : (
                        <ProductTable positions={lieferung.lieferpositionen} card={false} />
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )
      })}

      {planungen.length > visibleCount && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => setVisibleCount((c) => c + 2)}
            className="gap-2 bg-card"
          >
            <ChevronDown className="h-4 w-4" />
            {t('Weitere Lieferungen anzeigen')}
          </Button>
        </div>
      )}
      </div>
    </div>
  )
}
