import { useState } from 'react'
import { useI18n } from '@/lib/i18n'
import { useProjekt } from '@/lib/project'
import { formatZeitraum } from '@/lib/format'
import { filterByZeitraum } from '@/lib/zeitraum'
import type { Arbeitsangebot, Zeitraum } from '@/types'
import { Info, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ParticipateModal } from './ParticipateModal'

const PERIOD_OPTIONS: { value: Zeitraum; labelKey: string }[] = [
  { value: 'D', labelKey: 'Ab Heute' },
  { value: 'd', labelKey: 'Nur Heute' },
  { value: 'w', labelKey: 'Diese Woche' },
  { value: 'M', labelKey: 'Diesen Monat' },
  { value: 'V', labelKey: 'Vergangene' },
]

export function ArbeitsangeboteSection({ arbeitsangebote }: { arbeitsangebote: Arbeitsangebot[] }) {
  const { t } = useI18n()
  useProjekt() // subscribe for preiseSichtbar changes
  const [filter, setFilter] = useState('')
  const [zeitraum, setZeitraum] = useState<Zeitraum>('D')
  const [visibleCount, setVisibleCount] = useState(10)
  const [selectedOffer, setSelectedOffer] = useState<Arbeitsangebot | null>(null)

  const filtered = filterByZeitraum(arbeitsangebote, zeitraum)
    .filter((a) => {
      const q = filter.toLowerCase()
      return (
        a.titel.toLowerCase().includes(q) ||
        (a.bezeichnung && a.bezeichnung.toLowerCase().includes(q)) ||
        a.ort.toLowerCase().includes(q)
      )
    })
    .sort((a, b) => new Date(a.zeitVon).getTime() - new Date(b.zeitBis).getTime())

  const visible = filtered.slice(0, visibleCount)

  const vacancies = (a: Arbeitsangebot) => {
    const remaining = a.anzahlPersonen - a.anzahlEingeschriebene
    return a.mehrPersonenOk ? remaining >= 0 : remaining > 0
  }

  const participateButton = (a: Arbeitsangebot) => (
    <Button size="sm" variant="outline" disabled={!vacancies(a)} onClick={() => setSelectedOffer(a)}>
      <Plus className="w-3 h-3 mr-1" />
      {t('Teilnehmen')}
    </Button>
  )

  const categories = (a: Arbeitsangebot) =>
    (a.arbeitskategorien ?? [])
      .filter((k) => k.trim())
      .map((k) => (
        <span key={k} className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs">
          {k}
        </span>
      ))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          placeholder={t('Suchen...')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="flex h-10 w-full max-w-xs rounded-md border border-input bg-card px-3 py-2 text-sm"
        />
        <select
          value={zeitraum}
          onChange={(e) => setZeitraum(e.target.value as Zeitraum)}
          className="h-10 rounded-md border border-input bg-card px-3 py-2 text-sm"
          aria-label={t('Zeitraum')}
        >
          {PERIOD_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.labelKey)}
            </option>
          ))}
        </select>
      </div>

      {/* ── Desktop table (≥ md) ── */}
      <div className="hidden overflow-hidden rounded-lg border bg-card md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('Titel')}</th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('Zeitpunkt')}</th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('Ort')}</th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('#Pers.')}</th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('Kategorien')}</th>
                <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('Aktion')}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a.id} id={`arbeitsangebot${a.id}`} className="scroll-mt-20 border-t hover:bg-muted/50">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      {a.titel}
                      {a.bezeichnung && (
                        <span title={a.bezeichnung}>
                          <Info className="w-3 h-3 text-muted-foreground" />
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{formatZeitraum(a.zeitVon, a.zeitBis)}</td>
                  <td className="px-3 py-2">{a.ort}</td>
                  <td className="px-3 py-2">
                    {a.anzahlEingeschriebene} / {a.mehrPersonenOk ? `${a.anzahlPersonen}+` : `max. ${a.anzahlPersonen}`}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1 flex-wrap">{categories(a)}</div>
                  </td>
                  <td className="px-3 py-2 text-center">{participateButton(a)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Mobile cards (< md) ── */}
      <div className="space-y-3 md:hidden">
        {visible.map((a) => (
          <div key={a.id} id={`arbeitsangebot${a.id}`} className="scroll-mt-20 rounded-lg border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-medium">
                  {a.titel}
                  {a.bezeichnung && (
                    <span title={a.bezeichnung} className="ml-1 inline-block align-middle">
                      <Info className="inline h-3 w-3 text-muted-foreground" />
                    </span>
                  )}
                </h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{formatZeitraum(a.zeitVon, a.zeitBis)}</p>
              </div>
              {participateButton(a)}
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('Ort')}</dt>
                <dd className="text-right">{a.ort}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('#Pers.')}</dt>
                <dd>
                  {a.anzahlEingeschriebene} / {a.mehrPersonenOk ? `${a.anzahlPersonen}+` : `max. ${a.anzahlPersonen}`}
                </dd>
              </div>
            </dl>

            {(a.arbeitskategorien ?? []).some((k) => k.trim()) && (
              <div className="mt-2 flex gap-1 flex-wrap">{categories(a)}</div>
            )}
          </div>
        ))}
      </div>

      {filtered.length > visibleCount && (
        <button onClick={() => setVisibleCount((c) => c + 10)} className="text-sm text-primary hover:underline">
          {t('Mehr Angebot anzeigen')}
        </button>
      )}

      {arbeitsangebote.length === 0 && <p className="text-muted-foreground text-sm">{t('Keine Arbeitsangebote.')}</p>}

      {filtered.length === 0 && arbeitsangebote.length > 0 && (
        <p className="text-muted-foreground text-sm">{t('Keine arbeitsangeboten mit angewandten Filtern')}</p>
      )}

      {selectedOffer && <ParticipateModal offer={selectedOffer} onClose={() => setSelectedOffer(null)} />}
    </div>
  )
}
