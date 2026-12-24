import { useI18n } from '@/lib/i18n'
import { useProjekt } from '@/lib/project'
import type { Lieferposition } from '@/types'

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

/**
 * Product table for a set of positions (spec 3.6.3 / 3.13).
 * Price = preisEinheit × menge; menge 0/absent → base preisEinheit.
 * Prices only rendered when projekt.preiseSichtbar.
 */
export function ProductTable({
  positions,
  badges,
}: {
  positions: Lieferposition[]
  badges?: Record<number, string | undefined>
}) {
  const { t, currency } = useI18n()
  const projekt = useProjekt()
  const showPrices = !!projekt?.preiseSichtbar

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-muted-foreground">
          <th className="pb-1">{t('Produkt')}</th>
          <th className="pb-1">{t('Menge')}</th>
          <th className="pb-1">{t('Einheit')}</th>
          {showPrices && <th className="pb-1">{t('Preis')}</th>}
          <th className="pb-1">{t('Produzent')}</th>
        </tr>
      </thead>
      <tbody>
        {positions.map((pos, i) => (
          <tr key={`${pos.produktBeschrieb}-${i}`} className="border-t">
            <td className="py-1">
              {pos.produktBeschrieb}
              {badges?.[i] && (
                <span className="ml-1 inline-flex items-center rounded bg-secondary px-1 py-0.5 text-[10px]">
                  {badges[i]}
                </span>
              )}
            </td>
            <td className="py-1">{pos.menge || ''}</td>
            <td className="py-1">{unitShort(pos.einheit)}</td>
            {showPrices && (
              <td className="py-1">{currency(pos.menge ? pos.preisEinheit * pos.menge : pos.preisEinheit)}</td>
            )}
            <td className="py-1">{pos.produzentKurzzeichen}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
