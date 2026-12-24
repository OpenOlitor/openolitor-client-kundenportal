import { useState, Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import { get } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { downloadFile } from '@/lib/file-util'
import { formatCurrency, formatDate, formatTeilnehmerNummer } from '@/lib/format'
import { useProjekt } from '@/lib/project'
import type { Rechnung, RechnungsPosition, KontoDaten } from '@/types'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Copy, FileText, CheckCircle, XCircle, Circle, Loader2, Minus, Plus, ExternalLink } from 'lucide-react'

function StatusIcon({ status, overdue, label }: { status: string; overdue: boolean; label: string }) {
  switch (status) {
    case 'Bezahlt':
      return <CheckCircle aria-label={label} className="h-4 w-4 text-green-600" />
    case 'Storniert':
      return <XCircle aria-label={label} className="h-4 w-4 text-gray-400" />
    default:
      return <Circle aria-label={label} className={`h-4 w-4 ${overdue ? 'text-red-600' : 'text-gray-400'}`} />
  }
}

function PdfButtons({ rechnung, downloading, onDownload }: {
  rechnung: Rechnung
  downloading: Set<string>
  onDownload: (id: number, fileId?: string) => void
}) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-1">
      {rechnung.fileStoreId && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="text-destructive hover:text-destructive/80 disabled:opacity-50"
              aria-label={t('Rechnung herunterladen')}
              onClick={() => onDownload(rechnung.id)}
              disabled={downloading.has(String(rechnung.id))}
            >
              {downloading.has(String(rechnung.id)) ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>{t('Rechnung herunterladen')}</TooltipContent>
        </Tooltip>
      )}
      {rechnung.mahnungFileStoreIds?.filter((f) => String(f)).map((fid) => {
        const fidStr = String(fid)
        const key = `${rechnung.id}-${fidStr}`
        return (
          <Tooltip key={key}>
            <TooltipTrigger asChild>
              <button
                className="text-red-900 hover:text-red-700 disabled:opacity-50"
                aria-label={t('Mahnung herunterladen')}
                onClick={() => onDownload(rechnung.id, fidStr)}
                disabled={downloading.has(key)}
              >
                {downloading.has(key) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>{t('Mahnung herunterladen')}</TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          className="text-muted-foreground hover:text-foreground"
          aria-label={label}
          onClick={() => navigator.clipboard.writeText(value)}
        >
          <Copy className="h-3 w-3" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Detail row: lazy-loaded positions (spec 3.7). */
function DetailRow({ rechnung }: { rechnung: Rechnung }) {
  const { t } = useI18n()
  const { data, isLoading } = useQuery({
    queryKey: ['rechnung', rechnung.id],
    queryFn: () => get<Rechnung>(`kundenportal/rechnungen/${rechnung.id}`),
    staleTime: Infinity, // cache per spec quirk #10 (normalise)
  })

  const positions: RechnungsPosition[] = data?.rechnungsPositionen
    ? [...data.rechnungsPositionen].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    : []

  return (
    <tr className="bg-muted/30">
      <td colSpan={8} className="px-4 py-3">
        {isLoading && <p className="text-sm text-muted-foreground">{t('Details werden geladen...')}</p>}
        {!isLoading && positions.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('Keine Positionen')}</p>
        )}
        {positions.length > 0 && (
          <Table className="w-full bg-card">
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead className="w-12 px-3 text-right">#</TableHead>
                <TableHead className="px-3">{t('Titel')}</TableHead>
                <TableHead className="px-3">{t('Abo')}</TableHead>
                <TableHead className="whitespace-nowrap px-3 text-right">{t('Anzahl Lieferungen:')}</TableHead>
                <TableHead className="w-24 px-3 text-right">{t('Betrag')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {positions.map((p, i) => (
                <TableRow key={i} className="bg-card">
                  <TableCell className="px-3 text-right text-muted-foreground">
                    {p.sort ?? i + 1}
                  </TableCell>
                  <TableCell className="px-3">{p.beschrieb}</TableCell>
                  <TableCell className="px-3">
                    {(p.typ === 'Abo' || p.typ === 'ZusatzAbo') && p.abo ? (
                      <a
                        href={`#abo${p.abo.id}`}
                        className="inline-flex items-center gap-0.5 text-primary hover:underline"
                      >
                        {p.abo.id}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : p.typ ? (
                      <span className="text-muted-foreground">{p.typ}</span>
                    ) : (
                      <span className="text-muted-foreground">–</span>
                    )}
                  </TableCell>
                  <TableCell className="px-3 text-right">
                    {typeof p.anzahlLieferungen !== 'undefined' ? p.anzahlLieferungen : '–'}
                  </TableCell>
                  <TableCell className="px-3 text-right font-medium">
                    {p.betrag.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </td>
    </tr>
  )
}

export function RechnungenSection({
  rechnungen,
  kontodaten,
}: {
  rechnungen: Rechnung[]
  kontodaten?: KontoDaten
}) {
  const { t, currency, lang } = useI18n()
  const projekt = useProjekt()
  const [showAll, setShowAll] = useState(false)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [downloading, setDownloading] = useState<Set<string>>(new Set())

  const sorted = [...rechnungen].sort(
    (a, b) => new Date(b.rechnungsDatum).getTime() - new Date(a.rechnungsDatum).getTime()
  )
  // Initially only the 3 most recent; reveal gated when length > 4 (spec 7.6)
  const display = showAll || sorted.length <= 4 ? sorted : sorted.slice(0, 3)

  async function onDownload(id: number, fileId?: string) {
    const key = `${id}${fileId ? `-${fileId}` : ''}`
    setDownloading((prev) => new Set(prev).add(key))
    try {
      const path = fileId
        ? `kundenportal/rechnungen/${id}/aktionen/download/${fileId}`
        : `kundenportal/rechnungen/${id}/aktionen/downloadrechnung`
      await downloadFile(path, fileId ? `Mahnung-${id}.pdf` : `Rechnung-${id}.pdf`)
    } catch {
      // error surfaced by api layer on non-OK
    } finally {
      setDownloading((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
    }
  }

  function toggleExpand(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="space-y-4">
      {kontodaten && (
        <div className="space-y-1 rounded-lg border bg-card p-4 text-sm">
          {kontodaten.iban && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('IBAN für Einzahlungen:')}</span>
              <span className="font-mono">{formatTeilnehmerSafe(kontodaten.iban)}</span>
            </div>
          )}
          {kontodaten.teilnehmerNummer && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('Konto für Einzahlungen:')}</span>
              <span className="font-mono">{formatTeilnehmerNummer(kontodaten.teilnehmerNummer)}</span>
            </div>
          )}
        </div>
      )}

      {rechnungen.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('Es liegen noch keine Rechnungen vor.')}</p>
      ) : (
        <>
          {/* Desktop table (≥ md) */}
          <div className="hidden overflow-hidden rounded-lg border bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted hover:bg-muted">
                  <TableHead className="w-10 px-3" />
                  <TableHead className="w-20 px-3">{t('PDF')}</TableHead>
                  <TableHead className="px-3">{t('Rechnungsdatum')}</TableHead>
                  <TableHead className="px-3">{t('Fällig am')}</TableHead>
                  <TableHead className="px-3">{t('Titel')}</TableHead>
                  <TableHead className="px-3 text-right">{t('Betrag')}</TableHead>
                  <TableHead className="px-3">{t('Referenznummer')}</TableHead>
                  <TableHead className="px-3">{t('Status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {display.map((r) => {
                  const overdue =
                    new Date(r.faelligkeitsDatum) < new Date() && r.status !== 'Bezahlt' && r.status !== 'Storniert'
                  const isExpanded = expanded.has(r.id)
                  return (
                    <Fragment key={r.id}>
                      <TableRow>
                        <TableCell className="px-3">
                          <button
                            onClick={() => toggleExpand(r.id)}
                            aria-expanded={isExpanded}
                            aria-label={isExpanded ? t('Einklappen') : t('Ausklappen')}
                          >
                            {isExpanded ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                          </button>
                        </TableCell>
                        <TableCell className="px-3">
                          <PdfButtons rechnung={r} downloading={downloading} onDownload={onDownload} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3">{formatDate(r.rechnungsDatum)}</TableCell>
                        <TableCell className="whitespace-nowrap px-3">{formatDate(r.faelligkeitsDatum)}</TableCell>
                        <TableCell className="px-3">{r.titel}</TableCell>
                        <TableCell className="px-3 text-right">
                          {currency(r.betrag, projekt?.waehrung)}
                        </TableCell>
                        <TableCell className="px-3">
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-xs">{r.referenzNummer}</span>
                            <CopyButton
                              value={r.referenzNummer}
                              label={t('Referenznummer in Zwischenablage kopieren')}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="px-3">
                          <div className="flex items-center gap-1">
                            <StatusIcon status={r.status} overdue={overdue} label={r.status} />
                            <span title={r.status} className="text-xs text-muted-foreground">
                              {statusLabel(r.status, t)}
                            </span>
                            {r.esrNummer && (
                              <CopyButton
                                value={r.esrNummer}
                                label={t('ESR-Nummer kopieren (für Banken- und Post-Einzahlungen)')}
                              />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                      {isExpanded && <DetailRow rechnung={r} />}
                    </Fragment>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile table (< md): reduced columns per spec 3.7 — amount/due date as secondary lines */}
          <div className="overflow-x-auto rounded-lg border bg-card md:hidden">
            <Table className="w-full table-fixed">
              <TableHeader>
                <TableRow className="bg-muted hover:bg-muted">
                  <TableHead className="w-10 px-1.5">{t('PDF')}</TableHead>
                  <TableHead className="w-24 whitespace-nowrap px-2">{t('Datum')}</TableHead>
                  <TableHead className="px-2">{t('Titel')}</TableHead>
                  <TableHead className="w-14 px-1.5 text-center normal-case tracking-normal">{t('Status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {display.map((r) => {
                  const overdue =
                    new Date(r.faelligkeitsDatum) < new Date() && r.status !== 'Bezahlt' && r.status !== 'Storniert'
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="px-1.5">
                        <PdfButtons rechnung={r} downloading={downloading} onDownload={onDownload} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap px-2">{formatDate(r.rechnungsDatum)}</TableCell>
                      <TableCell className="break-words px-2">
                        {r.titel}
                        <span className="block font-medium">{formatCurrency(r.betrag, lang, projekt?.waehrung)}</span>
                        <span className="block text-xs text-muted-foreground">
                          {t('Fällig am')} {formatDate(r.faelligkeitsDatum)}
                          {overdue && <span className="ml-1 text-destructive">({t('überfällig')})</span>}
                        </span>
                        {r.aboId && (
                          <a href={`#abo${r.aboId}`} className="text-xs text-primary hover:underline">
                            {t('Abo')} {r.aboId}
                          </a>
                        )}
                      </TableCell>
                      <TableCell className="px-1.5 text-center">
                        <StatusIcon status={r.status} overdue={overdue} label={r.status} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {sorted.length > 4 && !showAll && (
            <button onClick={() => setShowAll(true)} className="text-sm text-primary hover:underline">
              {t('Die früheren Rechnungen anzeigen')}
            </button>
          )}
        </>
      )}
    </div>
  )
}

function formatTeilnehmerSafe(iban: string): string {
  // simple 4-block grouping via regex inline (avoid extra import cycle)
  return iban.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim()
}

const STATUS_LABELS: Record<string, string> = {
  Erstellt: 'Erstellt',
  Verschickt: 'Verschickt',
  MahnungVerschickt: 'Mahnung verschickt',
  Bezahlt: 'Bezahlt',
  Storniert: 'Storniert',
}

function statusLabel(status: string, t: (k: string) => string): string {
  return t(STATUS_LABELS[status] ?? status)
}
