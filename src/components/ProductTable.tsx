import { useI18n } from '@/lib/i18n'
import { useProjekt } from '@/lib/project'
import { cn } from '@/lib/utils'
import type { Lieferposition } from '@/types'
import type { ReactNode } from 'react'

/** Unit short labels (spec 06: St. | Bu. | gr | kg | l | Por.) */
const UNIT_SHORT: Record<string, string> = {
  STUECK: 'St.',
  BUND: 'Bu.',
  GRAMM: 'gr',
  KILOGRAMM: 'kg',
  LITER: 'l',
  PORTION: 'Por.',
}

export function unitShort(unit: string): string {
  return UNIT_SHORT[unit] ?? unit
}

/** One product group = the positions of one Abotyp (main Abo or Zusatzabo). */
export interface ProductGroup {
  abotypBeschrieb?: string
  farbCode?: string
  positions: Lieferposition[]
}

/**
 * Group-header style for an Abotyp: its configured colour as background; when
 * it has none, the same slight gray as the table head. On dark colours the
 * text switches to white (relative luminance of the hex) so any tenant colour
 * stays readable.
 */
function groupHeaderStyle(farbCode?: string): React.CSSProperties | undefined {
  if (!farbCode) return undefined
  const m = /^#?([0-9a-f]{6})$/i.exec(farbCode.trim())
  if (!m) return undefined
  const n = parseInt(m[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return { backgroundColor: farbCode, ...(luminance < 0.5 ? { color: '#fff' } : {}) }
}

/**
 * Product table for a set of positions (spec 3.6.3 / 3.13).
 * Price = preisEinheit × menge; menge 0/absent → base preisEinheit.
 * Prices only rendered when projekt.preiseSichtbar.
 *
 * Two modes:
 * - `groups` (personal basket): positions grouped by Abotyp. With more than
 *   one non-empty group each gets a header row (colour of the Abotyp where
 *   known) — this is how Zusatzabo (Z-*) content appears in the list. With
 *   zero or one group the table renders flat (badge = group name).
 * - `positions` (public page): one flat table, embedded in the caller's panel
 *   chrome (`card={false}`).
 */
export function ProductTable({
  positions,
  badges,
  groups,
  card = true,
}: {
  positions?: Lieferposition[]
  badges?: Record<number, string | undefined>
  groups?: ProductGroup[]
  card?: boolean
}) {
  const { t, currency } = useI18n()
  const projekt = useProjekt()
  const showPrices = !!projekt?.preiseSichtbar
  const headPad = card ? 'px-3 py-2' : 'pb-1'
  const cellPad = card ? 'px-3 py-1.5' : 'py-1'
  const colSpan = showPrices ? 5 : 4

  const nonEmpty = groups?.filter((g) => g.positions.length > 0)
  const grouped = !!nonEmpty && nonEmpty.length > 1

  let rows: ReactNode

  if (grouped) {
    // group-header mode: one header row per Abotyp, then its positions
    rows = nonEmpty!.flatMap((g) => [
      <tr key={`h-${g.abotypBeschrieb}`}>
        <td
          colSpan={colSpan}
          className={cn(cellPad, 'text-xs font-semibold', !g.farbCode && 'bg-muted/60')}
          style={groupHeaderStyle(g.farbCode)}
        >
          {g.abotypBeschrieb}
        </td>
      </tr>,
      ...g.positions.map((pos, i) => (
        <tr key={`${g.abotypBeschrieb}-${pos.produktBeschrieb}-${i}`} className={cn(card && 'border-b last:border-b-0')}>
          <ProductCells pos={pos} cellPad={cellPad} showPrices={showPrices} currency={currency} />
        </tr>
      )),
    ])
  } else {
    // flat mode: single group (badge = its name) or legacy positions/badges
    const flat = nonEmpty?.length === 1 ? nonEmpty[0].positions : (positions ?? [])
    const flatBadges =
      nonEmpty?.length === 1
        ? Object.fromEntries(flat.map((_, i) => [i, nonEmpty[0].abotypBeschrieb]))
        : badges
    rows = flat.map((pos, i) => (
      <tr key={`${pos.produktBeschrieb}-${i}`} className={cn(card && 'border-b last:border-b-0')}>
        <ProductCells
          pos={pos}
          cellPad={cellPad}
          showPrices={showPrices}
          currency={currency}
          badge={flatBadges?.[i]}
        />
      </tr>
    ))
  }

  const table = (
    <table className="w-full text-sm">
      <thead>
        <tr className={cn('border-b text-left text-xs text-muted-foreground', card && 'bg-muted/60')}>
          <th className={cn('font-medium', headPad)}>{t('Produkt')}</th>
          <th className={cn('font-medium', headPad)}>{t('Menge')}</th>
          <th className={cn('font-medium', headPad)}>{t('Einheit')}</th>
          {showPrices && <th className={cn('font-medium', headPad)}>{t('Preis')}</th>}
          <th className={cn('font-medium', headPad)}>{t('Produzent')}</th>
        </tr>
      </thead>
      <tbody>{rows}</tbody>
    </table>
  )

  if (!card) return table
  return <div className="overflow-hidden rounded-md border bg-card">{table}</div>
}

function ProductCells({
  pos,
  cellPad,
  showPrices,
  currency,
  badge,
}: {
  pos: Lieferposition
  cellPad: string
  showPrices: boolean
  currency: (v: number) => string
  badge?: string
}) {
  return (
    <>
      <td className={cellPad}>
        {pos.produktBeschrieb}
        {badge && (
          <span className="ml-1 inline-flex items-center rounded bg-secondary px-1 py-0.5 text-[10px]">
            {badge}
          </span>
        )}
      </td>
      <td className={cellPad}>{pos.menge || ''}</td>
      <td className={cellPad}>{unitShort(pos.einheit)}</td>
      {showPrices && (
        <td className={cellPad}>{currency(pos.menge ? pos.preisEinheit * pos.menge : pos.preisEinheit)}</td>
      )}
      <td className={cellPad}>{pos.produzentKurzzeichen}</td>
    </>
  )
}
