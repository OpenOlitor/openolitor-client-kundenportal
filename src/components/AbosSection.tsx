import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { get, post, del } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { useProjekt } from '@/lib/project'
import { formatDate, formatDateWithWeekday } from '@/lib/format'
import { showError } from '@/lib/alerts'
import type { Abo, Lieferung, Abwesenheit } from '@/types'
import type { ProductGroup } from '@/components/ProductTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { HtmlRemarks } from '@/components/HtmlRemarks'
import { ProductTable } from '@/components/ProductTable'
import { Plus, X, Info, Loader2, Minus, ChevronDown, ChevronUp } from 'lucide-react'

/** An absence may be created/deleted only when the referenced delivery is not yet planned (spec 7.3). */
function isLieferungOpen(lieferdaten: Abo['lieferdaten'], lieferungId: number): boolean {
  const ld = (lieferdaten ?? []).find((l) => l.id === lieferungId)
  return !ld || !ld.lieferplaningId
}

function isRunning(abo: Abo, now: Date): boolean {
  return !abo.ende || new Date(abo.ende) > now
}

function AbsencesPanel({ abo }: { abo: Abo }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [pendingOnly, setPendingOnly] = useState(true)
  const [pickerOpen, setPickerOpen] = useState(false)

  const running = isRunning(abo, new Date())
  const quota = abo.abotyp?.anzahlAbwesenheiten ?? 0
  const usedToday = useMemo(() => {
    if (quota <= 0) return (abo.abwesenheiten ?? []).length
    return (abo.abwesenheiten ?? []).filter((aw) => isLieferungOpen(abo.lieferdaten ?? [], aw.lieferungId)).length
  }, [abo, quota])

  const visible: Abwesenheit[] = pendingOnly
    ? (abo.abwesenheiten ?? []).filter((aw) => isLieferungOpen(abo.lieferdaten ?? [], aw.lieferungId))
    : [...(abo.abwesenheiten ?? [])]

  const eligible = useMemo(() => {
    if (!running || (abo.lieferdaten ?? []).length === 0) return []
    const start = new Date(abo.start)
    const ende = abo.ende ? new Date(abo.ende) : null
    return (abo.lieferdaten ?? []).filter((l) => {
      const covered = (abo.abwesenheiten ?? []).some((a) => a.lieferungId === l.id)
      const d = new Date(l.datum)
      return !covered && d >= start && (!ende || d <= ende) && isLieferungOpen(abo.lieferdaten ?? [], l.id)
    })
  }, [abo, running])

  const createMutation = useMutation({
    mutationFn: (lieferungId: number) => {
      const ld = (abo.lieferdaten ?? []).find((l) => l.id === lieferungId)!
      return post(`kundenportal/abos/${abo.id}/abwesenheiten`, {
        datum: ld.datum,
        lieferungId,
        aboId: abo.id,
        kundeId: abo.kundeId,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['abos'] })
      setPickerOpen(false)
    },
    onError: () => showError(t('Die Abwesenheit konnte nicht eingetragen werden.')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => del(`kundenportal/abos/${abo.id}/abwesenheiten/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['abos'] }),
    onError: () => showError(t('Die Abwesenheit konnte nicht entfernt werden.')),
  })

  return (
    <div className="mt-4 border-t pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <span className="text-sm font-medium">{t('Abwesenheiten')}</span>
          <span className="text-xs text-muted-foreground">
            {usedToday}
            {quota > 0 && ` / ${quota}`}
          </span>
          {(abo.anzahlAbwesenheiten ?? []).length > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button aria-label={t('Kontingent')} className="text-muted-foreground hover:text-foreground">
                  <Info className="h-3 w-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                <div className="space-y-0.5">
                  {(abo.anzahlAbwesenheiten ?? []).map((item) => (
                    <div key={item.key}>
                      {item.key}: {item.value}
                    </div>
                  ))}
                </div>
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* pendente/alle toggle (spec 3.6.2) */}
        <div className="flex items-center gap-1 text-xs">
          <button
            className={`rounded px-2 py-0.5 ${pendingOnly ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}
            onClick={() => setPendingOnly(true)}
          >
            {t('pendente')}
          </button>
          <button
            className={`rounded px-2 py-0.5 ${!pendingOnly ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}
            onClick={() => setPendingOnly(false)}
          >
            {t('alle')}
          </button>
        </div>
      </div>

      {visible.length > 0 ? (
        <ul className="space-y-1">
          {visible
            .sort((a, b) => new Date(b.datum).getTime() - new Date(a.datum).getTime())
            .map((aw) => {
              const open = isLieferungOpen(abo.lieferdaten ?? [], aw.lieferungId)
              return (
                <li key={aw.id} className="flex items-center justify-between text-sm">
                  <span>{formatDateWithWeekday(aw.datum)}</span>
                  {open && (
                    <button
                      onClick={() => deleteMutation.mutate(aw.id)}
                      disabled={deleteMutation.isPending}
                      className="text-destructive hover:text-destructive/80 disabled:opacity-50"
                      aria-label={t('Löschen')}
                    >
                      {deleteMutation.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <X className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </li>
              )
            })}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">{t('Keine Abwesenheiten')}</p>
      )}

      {running && (abo.lieferdaten ?? []).length > 0 && (
        <div className="mt-2">
          {pickerOpen ? (
            <div className="space-y-1 rounded-md border p-2">
              <p className="text-xs font-medium">{t('Lieferdatum wählen:')}</p>
              {eligible.length === 0 && <p className="text-xs text-muted-foreground">{t('Keine offenen Lieferdaten')}</p>}
              {eligible.map((l) => (
                <button
                  key={l.id}
                  className="block w-full rounded px-2 py-1 text-left text-sm hover:bg-accent disabled:opacity-50"
                  onClick={() => createMutation.mutate(l.id)}
                  disabled={createMutation.isPending}
                >
                  {formatDateWithWeekday(l.datum)}
                </button>
              ))}
              <button className="text-xs text-muted-foreground hover:underline" onClick={() => setPickerOpen(false)}>
                {t('Abbrechen')}
              </button>
            </div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setPickerOpen(true)}>
              <Plus className="mr-1 h-3 w-3" />
              {t('Abwesenheit erfassen')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Korbinhalt (spec 3.6.3 / 7.5) — production-style collapsible:
 * collapsed by default ("+"), lazy-loads endpoints 19+20 on first expand,
 * shows "Der aktuelle Korb"/"Der nächste Korb" + archive "Die früheren Körbe".
 */
function BasketContents({ abo }: { abo: Abo }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(true)
  const [archiveOpen, setArchiveOpen] = useState(true)
  const [archiveCount, setArchiveCount] = useState(6)

  const { data: lieferungen, isLoading } = useQuery({
    queryKey: ['lieferungen', abo.id],
    queryFn: async () => {
      await get(`kundenportal/abos/${abo.id}/zusatzabos`)
      return get<Lieferung[]>(
        `kundenportal/abos/${abo.abotypId}/vertriebe/${abo.vertriebId}/abo/${abo.id}/lieferungenMainAndAdditional`
      )
    },
    enabled: open,
  })

  const filtered = useMemo(() => {
    if (!lieferungen) return []
    const start = new Date(abo.start)
    const ende = abo.ende ? new Date(abo.ende) : null
    return (lieferungen ?? [])
      .filter((l) => {
        const d = new Date(l.datum)
        return d >= start && (!ende || d <= ende)
      })
      .sort((a, b) => new Date(b.datum).getTime() - new Date(a.datum).getTime())
  }, [lieferungen, abo])

  const current = filtered[0]
  // The current basket = all rows sharing the current date (main + Zusatzabos);
  // the archive must exclude every one of them, not just the first row.
  const currentKey = current ? formatDate(current.datum) : ''
  // Archive is grouped per date (production style: one entry per delivery date),
  // positions aggregated across the rows sharing that date — same as the current basket.
  const archive = useMemo(() => {
    if (!current) return []
    const byDate = new Map<
      string,
      {
        datum: Date
        groups: Map<string, ProductGroup>
        bemerkungen?: string
      }
    >()
    for (const l of filtered) {
      const key = formatDate(l.datum)
      if (key === currentKey) continue
      let entry = byDate.get(key)
      if (!entry) {
        entry = { datum: l.datum, groups: new Map() }
        byDate.set(key, entry)
      }
      if (!entry.bemerkungen && l.lieferplanungBemerkungen) entry.bemerkungen = l.lieferplanungBemerkungen
      const abo = l.abotypBeschrieb ?? ''
      let g = entry.groups.get(abo)
      if (!g) {
        g = { abotypBeschrieb: abo || undefined, farbCode: l.abotyp?.farbCode, positions: [] }
        entry.groups.set(abo, g)
      }
      g.positions.push(...(l.lieferpositionen ?? []))
    }
    return [...byDate.values()].map((e) => ({ datum: e.datum, bemerkungen: e.bemerkungen, groups: [...e.groups.values()] }))
  }, [filtered, current, currentKey])
  const shownArchive = archive.slice(0, archiveCount)

  // All deliveries sharing the current date (main + Zusatzabos), grouped by
  // Abotyp in endpoint order (main first) — Zusatzabo (Z-*) groups carry
  // their own content when deliveries exist.
  const currentGroups = useMemo<ProductGroup[]>(() => {
    if (!current) return []
    const sameDate = filtered.filter((l) => formatDate(l.datum) === formatDate(current.datum))
    const map = new Map<string, ProductGroup>()
    for (const l of sameDate) {
      const key = l.abotypBeschrieb ?? ''
      let g = map.get(key)
      if (!g) {
        g = { abotypBeschrieb: key || undefined, farbCode: l.abotyp?.farbCode, positions: [] }
        map.set(key, g)
      }
      g.positions.push(...(l.lieferpositionen ?? []))
    }
    return [...map.values()]
  }, [current, filtered])

  const isNext = current ? new Date(current.datum) > new Date() : false

  return (
    <div>
      {/* Collapsible toggle (production style: bare +/− icon) */}
      <button
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? t('Korbinhalt ausblenden') : t('Korbinhalt anzeigen')}
      >
        {open ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
      </button>

      {open && isLoading && <p className="mt-2 text-xs text-muted-foreground">{t('Wird geladen…')}</p>}

      {open && !isLoading && filtered.length === 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t('Es wurden noch keine Körbe dieses Typs geplant oder geliefert.')}
        </p>
      )}

      {open && !isLoading && current && (
        <div className="mt-2 space-y-3">
          {/* Current basket panel */}
          <div>
            <h3 className="text-sm font-semibold">
              {isNext ? t('Der nächste Korb') : t('Der aktuelle Korb')} {t('vom')} {formatDate(current.datum)}
            </h3>
            {current.lieferplanungBemerkungen && (
              <HtmlRemarks html={current.lieferplanungBemerkungen} className="mt-2 text-sm" />
            )}
            <div className="mt-2">
              <ProductTable groups={currentGroups} />
            </div>
          </div>

          {/* Archive: "Die früheren Körbe" */}
          {archive.length > 0 && (
            <div className="rounded-md border">
              <button
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-medium hover:bg-muted/50"
                onClick={() => setArchiveOpen((o) => !o)}
                aria-expanded={archiveOpen}
              >
                {t('Die früheren Körbe')}
                {archiveOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {archiveOpen && (
                <div className="divide-y">
                  {shownArchive.map((entry) => (
                    <details key={formatDate(entry.datum)} className="group px-3 py-2">
                      <summary className="cursor-pointer list-none text-sm font-medium text-primary hover:underline">
                        {formatDate(entry.datum)}
                      </summary>
                      <div className="mt-2 space-y-2">
                        {entry.bemerkungen && (
                          <HtmlRemarks html={entry.bemerkungen} className="text-xs" />
                        )}
                        <ProductTable groups={entry.groups} />
                      </div>
                    </details>
                  ))}
                  {archive.length > shownArchive.length && (
                    <button
                      className="w-full px-3 py-2 text-left text-sm font-medium text-primary hover:bg-muted/50"
                      onClick={() => setArchiveCount((c) => c + 5)}
                    >
                      {t('Weitere Körbe anzeigen...')}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function AbosSection({ abos }: { abos: Abo[] }) {
  const { t, currency } = useI18n()
  const projekt = useProjekt()
  const [showExpired, setShowExpired] = useState(false)

  const now = new Date()
  const sorted = [...abos].sort((a, b) => b.id - a.id)
  const visible = showExpired ? sorted : sorted.filter((a) => !a.ende || new Date(a.ende) > now)
  const hiddenCount = sorted.length - visible.length

  return (
    <div className="space-y-4">
      {hiddenCount > 0 && !showExpired && (
        <button onClick={() => setShowExpired(true)} className="text-sm text-primary hover:underline">
          {t('Auch ausgelaufene Abos anzeigen')} ({hiddenCount})
        </button>
      )}

      {/* Full-width cards (production style), details left / basket right */}
      <div className="space-y-4">
        {visible.map((abo) => (
          <div key={abo.id} id={`abo${abo.id}`} className="scroll-mt-20 rounded-lg border bg-card p-4 shadow-sm">
            <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-5">
              {/* Left (2/5): abo details + absences */}
              <div className="md:col-span-2">
                <h3 className="mb-3 font-semibold">
                  <span className="mr-2 text-sm text-muted-foreground">{abo.id}</span>
                  {abo.abotypName}
                </h3>

                <dl className="space-y-1 text-sm">
                  {abo.depotName && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('Depot:')}</dt>
                      <dd>{abo.depotName}</dd>
                    </div>
                  )}
                  {abo.tourName && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('Tour:')}</dt>
                      <dd>{abo.tourName}</dd>
                    </div>
                  )}
                  {abo.vertrieb?.liefertag && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('Liefertag:')}</dt>
                      <dd>{abo.vertrieb.liefertag}</dd>
                    </div>
                  )}
                  {abo.abotyp?.lieferrhythmus && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('Lieferrhythmus:')}</dt>
                      <dd>{abo.abotyp.lieferrhythmus}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">{t('Preis:')}</dt>
                    <dd>{currency(abo.price ?? abo.abotyp?.preis ?? 0, projekt?.waehrung)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">{t('Laufzeit:')}</dt>
                    <dd>
                      {t('Von')} {formatDate(abo.start)}
                      {abo.ende && ` ${t('bis')} ${formatDate(abo.ende)}`}
                    </dd>
                  </div>
                  {(abo.zusatzAbotypNames ?? []).length > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">{t('Zusatzabos:')}</dt>
                      <dd className="flex flex-wrap justify-end gap-1">
                        {(abo.zusatzAbotypNames ?? []).map((name) => (
                          <Badge key={name} variant="secondary">
                            {name}
                          </Badge>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>

                <AbsencesPanel abo={abo} />
              </div>

              {/* Right (3/5, desktop): current basket, expanded by default */}
              <div className="md:col-span-3 md:border-l md:pl-6">
                <BasketContents abo={abo} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {visible.length === 0 && <p className="text-sm text-muted-foreground">{t('Keine Abos vorhanden.')}</p>}
    </div>
  )
}
