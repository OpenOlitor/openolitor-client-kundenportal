import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { get } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { useAuthStore } from '@/lib/auth'
import { useProjekt } from '@/lib/project'
import type { Abo, Rechnung, Arbeitseinsatz, Arbeitsangebot, KontoDaten } from '@/types'
import { AbosSection } from '@/components/AbosSection'
import { RechnungenSection } from '@/components/RechnungenSection'
import { ArbeitseinsaetzeSection } from '@/components/ArbeitseinsaetzeSection'
import { ArbeitsangeboteSection } from '@/components/ArbeitsangeboteSection'
import { FiscalYearFilter } from '@/components/FiscalYearFilter'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Info } from 'lucide-react'

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const projekt = useProjekt()
  const { t } = useI18n()
  const [gj, setGj] = useState<number | undefined>(undefined)

  const { data: abos } = useQuery({
    queryKey: ['abos'],
    queryFn: () => get<Abo[]>('kundenportal/abos'),
    enabled: !!user && user.rolle !== 'Guest',
  })

  const { data: rechnungen } = useQuery({
    queryKey: ['rechnungen'],
    queryFn: () => get<Rechnung[]>('kundenportal/rechnungen'),
    enabled: !!user && user.rolle !== 'Guest',
  })

  const { data: kontodaten } = useQuery({
    queryKey: ['kontodaten'],
    queryFn: () => get<KontoDaten>('kundenportal/kontodaten'),
    enabled: !!user && user.rolle !== 'Guest',
  })

  const { data: arbeitseinsaetze } = useQuery({
    queryKey: ['arbeitseinsaetze', gj],
    queryFn: () =>
      get<Arbeitseinsatz[]>(gj ? `kundenportal/arbeitseinsaetze?g=${gj}` : 'kundenportal/arbeitseinsaetze'),
    enabled: !!user && user.rolle !== 'Guest',
  })

  const { data: arbeitsangebote } = useQuery({
    queryKey: ['arbeitsangebote', gj],
    queryFn: () =>
      get<Arbeitsangebot[]>(gj ? `kundenportal/arbeitsangebote?g=${gj}` : 'kundenportal/arbeitsangebote'),
    enabled: !!user && user.rolle !== 'Guest',
  })

  if (!user || user.rolle === 'Guest') {
    return <div className="p-8 text-center">{t('Bitte anmelden')}</div>
  }

  return (
    <div className="space-y-12">
      <section id="abos" className="scroll-mt-16">
        <h2 className="mb-4 text-xl font-semibold">{t('Deine Abos')}</h2>
        <AbosSection abos={abos ?? []} />
      </section>

      <section id="rechnungen" className="scroll-mt-16">
        <div className="mb-4 flex items-center gap-2">
          <h2 className="text-xl font-semibold">{t('Deine Rechnungen')}</h2>
          <Tooltip>
            <TooltipTrigger asChild>
              <button aria-label={t('Info')} className="text-muted-foreground hover:text-foreground">
                <Info className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {t('Der Rechnungsstatus wird periodisch durch die Administration aktualisiert. Eine bereits bezahlte Rechnung kann also noch als unbezahlt angezeigt werden.')}
            </TooltipContent>
          </Tooltip>
        </div>
        <RechnungenSection rechnungen={rechnungen ?? []} kontodaten={kontodaten} />
      </section>

      <section id="arbeitseinsaetze" className="scroll-mt-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{t('Deine Arbeitseinsätze')}</h2>
          <FiscalYearFilter projektId={projekt?.id} onChange={setGj} />
        </div>
        <ArbeitseinsaetzeSection arbeitseinsaetze={arbeitseinsaetze ?? []} />
      </section>

      <section id="arbeitsangebote" className="scroll-mt-16">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">{t('Wo ist Mitarbeit möglich?')}</h2>
          <FiscalYearFilter projektId={projekt?.id} onChange={setGj} />
        </div>
        <ArbeitsangeboteSection arbeitsangebote={arbeitsangebote ?? []} />
      </section>
    </div>
  )
}
