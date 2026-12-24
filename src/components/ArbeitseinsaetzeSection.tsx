import { Fragment, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { del } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { useAuthStore } from '@/lib/auth'
import { formatZeitraum, splitHtmlRemarks } from '@/lib/format'
import { groupEinsaetze, deadlinePassed } from '@/lib/einsatz-gruppierung'
import { showInfo, showError } from '@/lib/alerts'
import type { Arbeitseinsatz, Arbeitsangebot } from '@/types'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { HtmlRemarks } from '@/components/HtmlRemarks'
import { ParticipateModal } from './ParticipateModal'
import { Pencil, Minus, ChevronDown, ChevronUp, X } from 'lucide-react'

/** Shared edit/delete action buttons (desktop row + mobile card). */
function EinsatzActions({
  nearDeadline,
  canAct,
  deadlineTooltip,
  onEdit,
  onDelete,
}: {
  nearDeadline: boolean
  canAct: boolean
  deadlineTooltip: string
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={nearDeadline ? 0 : -1}>
            <button
              className="rounded p-1.5 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={t('Bearbeiten')}
              disabled={!canAct}
              onClick={onEdit}
            >
              <Pencil className="h-4 w-4" />
            </button>
          </span>
        </TooltipTrigger>
        {nearDeadline && <TooltipContent>{deadlineTooltip}</TooltipContent>}
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={nearDeadline ? 0 : -1}>
            <button
              className="rounded p-1.5 text-destructive hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={t('Entfernen')}
              disabled={!canAct}
              onClick={onDelete}
            >
              <Minus className="h-4 w-4" />
            </button>
          </span>
        </TooltipTrigger>
        {nearDeadline && <TooltipContent>{deadlineTooltip}</TooltipContent>}
      </Tooltip>
    </div>
  )
}

function Remarks({ cancelled, remarks }: { cancelled: boolean; remarks: string }) {
  const { t } = useI18n()
  const { needsPreview } = splitHtmlRemarks(remarks)
  return (
    <>
      {cancelled && (
        <span className="mr-1 inline-flex items-center gap-0.5 text-destructive">
          <X className="h-3 w-3" />
          {t('Abgesagt')}
        </span>
      )}
      {remarks && !needsPreview && <span dangerouslySetInnerHTML={{ __html: remarks }} />}
      {remarks && needsPreview && <HtmlRemarks html={remarks} className="inline" />}
    </>
  )
}

function CoworkerList({ coworkers }: { coworkers: { name: string; email: string }[] }) {
  const { t } = useI18n()
  return (
    <div className="space-y-1 text-sm">
      {coworkers.map((c, i) => (
        <div key={i}>
          {t('Name:')} {c.name} · {t('E-mail:')} {c.email}
        </div>
      ))}
    </div>
  )
}

export function ArbeitseinsaetzeSection({ arbeitseinsaetze }: { arbeitseinsaetze: Arbeitseinsatz[] }) {
  const { t } = useI18n()
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [editState, setEditState] = useState<{ offer: Arbeitsangebot; existing: Arbeitseinsatz } | null>(null)

  const grouped = groupEinsaetze(arbeitseinsaetze, user?.id)

  const deleteMutation = useMutation({
    mutationFn: (id: number) => del(`kundenportal/arbeitseinsaetze/${id}`),
    onSuccess: () => {
      showInfo(t('Arbeitsangebot erfolgreich gelöscht.'))
      queryClient.invalidateQueries({ queryKey: ['arbeitseinsaetze'] })
      queryClient.invalidateQueries({ queryKey: ['arbeitsangebote'] })
    },
    onError: (e) => showError((e as Error).message),
  })

  function toggleExpand(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const deadlineTooltip = t(
    'Sie können diese Zuordnung nicht entfernen, da sie zu nahe am Ausführungsdatum liegt'
  )

  if (grouped.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">
        {t('Du hast dich in keine Arbeitseinsaetze eingeschrieben.')}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* ── Desktop table (≥ md) ── */}
      <div className="hidden overflow-hidden rounded-lg border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted hover:bg-muted">
              <TableHead className="w-8 px-2" />
              <TableHead className="px-3">{t('Titel')}</TableHead>
              <TableHead className="px-3">{t('Zeitpunkt')}</TableHead>
              <TableHead className="px-3">{t('# Pers.')}</TableHead>
              <TableHead className="px-3">{t('bisher eingeschrieben')}</TableHead>
              <TableHead className="px-3">{t('Bemerkungen')}</TableHead>
              <TableHead className="px-3 text-center">{t('Aktionen')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grouped.map((g) => {
              const isExpanded = expanded.has(g.arbeitsangebotId)
              const cancelled = g.arbeitsangebotStatus === 'Abgesagt'
              const nearDeadline = g.ownRegistration ? deadlinePassed(g.zeitBis) : false
              const canAct = !cancelled && !!g.ownRegistration && !nearDeadline
              const remarks = g.ownRegistration?.bemerkungen ?? ''

              return (
                <Fragment key={g.arbeitsangebotId}>
                  <TableRow>
                    <TableCell className="px-2">
                      {g.coworkers.length > 0 && (
                        <button onClick={() => toggleExpand(g.arbeitsangebotId)} aria-expanded={isExpanded}>
                          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      )}
                    </TableCell>
                    <TableCell className="px-3">
                      {cancelled ? (
                        <span className="text-muted-foreground">{g.arbeitsangebotTitel}</span>
                      ) : (
                        <a
                          href={`#arbeitsangebot${g.arbeitsangebotId}`}
                          className="text-primary hover:underline"
                        >
                          {g.arbeitsangebotTitel}
                        </a>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3">{formatZeitraum(g.zeitVon, g.zeitBis)}</TableCell>
                    <TableCell className="px-3">{g.ownRegistration?.anzahlPersonen ?? 0}</TableCell>
                    <TableCell className="px-3">{g.anzahlEingeschriebene}</TableCell>
                    <TableCell className="max-w-xs px-3">
                      <Remarks cancelled={cancelled} remarks={remarks} />
                    </TableCell>
                    <TableCell className="px-3 text-center">
                      {g.ownRegistration && !cancelled && (
                        <div className="flex items-center justify-center">
                          <EinsatzActions
                            nearDeadline={nearDeadline}
                            canAct={canAct}
                            deadlineTooltip={deadlineTooltip}
                            onEdit={() =>
                              g.ownRegistration &&
                              setEditState({
                                offer: {
                                  id: g.arbeitsangebotId,
                                  titel: g.arbeitsangebotTitel,
                                  bezeichnung: '',
                                  ort: '',
                                  zeitVon: g.zeitVon,
                                  zeitBis: g.zeitBis,
                                  anzahlPersonen:
                                    g.anzahlEingeschriebene + (g.ownRegistration?.anzahlPersonen ?? 0),
                                  anzahlEingeschriebene: g.anzahlEingeschriebene,
                                  mehrPersonenOk: false,
                                  arbeitskategorien: [],
                                  status: g.arbeitsangebotStatus,
                                },
                                existing: g.ownRegistration,
                              })
                            }
                            onDelete={() => g.ownRegistration && deleteMutation.mutate(g.ownRegistration.id)}
                          />
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                  {isExpanded && g.coworkers.length > 0 && (
                    <TableRow key={`${g.arbeitsangebotId}-detail`} className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={7} className="px-6 py-2">
                        <CoworkerList coworkers={g.coworkers} />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* ── Mobile cards (< md) ── */}
      <div className="space-y-3 md:hidden">
        {grouped.map((g) => {
          const isExpanded = expanded.has(g.arbeitsangebotId)
          const cancelled = g.arbeitsangebotStatus === 'Abgesagt'
          const nearDeadline = g.ownRegistration ? deadlinePassed(g.zeitBis) : false
          const canAct = !cancelled && !!g.ownRegistration && !nearDeadline
          const remarks = g.ownRegistration?.bemerkungen ?? ''

          return (
            <div key={g.arbeitsangebotId} className="rounded-lg border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {cancelled ? (
                    <h3 className="font-medium text-muted-foreground">{g.arbeitsangebotTitel}</h3>
                  ) : (
                    <a
                      href={`#arbeitsangebot${g.arbeitsangebotId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {g.arbeitsangebotTitel}
                    </a>
                  )}
                  <p className="mt-0.5 text-sm text-muted-foreground">{formatZeitraum(g.zeitVon, g.zeitBis)}</p>
                </div>
                {g.ownRegistration && !cancelled && (
                  <EinsatzActions
                    nearDeadline={nearDeadline}
                    canAct={canAct}
                    deadlineTooltip={deadlineTooltip}
                    onEdit={() =>
                      g.ownRegistration &&
                      setEditState({
                        offer: {
                          id: g.arbeitsangebotId,
                          titel: g.arbeitsangebotTitel,
                          bezeichnung: '',
                          ort: '',
                          zeitVon: g.zeitVon,
                          zeitBis: g.zeitBis,
                          anzahlPersonen:
                            g.anzahlEingeschriebene + (g.ownRegistration?.anzahlPersonen ?? 0),
                          anzahlEingeschriebene: g.anzahlEingeschriebene,
                          mehrPersonenOk: false,
                          arbeitskategorien: [],
                          status: g.arbeitsangebotStatus,
                        },
                        existing: g.ownRegistration,
                      })
                    }
                    onDelete={() => g.ownRegistration && deleteMutation.mutate(g.ownRegistration.id)}
                  />
                )}
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('# Pers.')}</dt>
                  <dd>{g.ownRegistration?.anzahlPersonen ?? 0}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('bisher eingeschrieben')}</dt>
                  <dd>{g.anzahlEingeschriebene}</dd>
                </div>
              </dl>

              {remarks && (
                <div className="mt-2 text-sm">
                  <Remarks cancelled={cancelled} remarks={remarks} />
                </div>
              )}

              {g.coworkers.length > 0 && (
                <div className="mt-2 border-t pt-2">
                  <button
                    className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                    onClick={() => toggleExpand(g.arbeitsangebotId)}
                    aria-expanded={isExpanded}
                  >
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    {t('Mitmachende')} ({g.coworkers.length})
                  </button>
                  {isExpanded && (
                    <div className="mt-2">
                      <CoworkerList coworkers={g.coworkers} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {editState && (
        <ParticipateModal
          offer={editState.offer}
          existing={editState.existing}
          onClose={() => setEditState(null)}
        />
      )}
    </div>
  )
}
