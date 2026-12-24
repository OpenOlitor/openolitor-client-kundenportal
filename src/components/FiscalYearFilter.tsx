import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Cookies from 'js-cookie'
import { get } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { toGeschaeftsjahre, formatGeschaeftsjahrLabel, type Geschaeftsjahr } from '@/lib/geschaeftsjahr'
import type { GeschaeftsjahrStart } from '@/types'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const COOKIE_KEY = 'gjFilterSelected'
const COOKIE_OPTS = { expires: 3650 }

/**
 * Fiscal-year filter (spec 3.11).
 * Options = project GJ starts (newest first) + "Alle" first.
 * Selection persisted in cookie; onChange receives the raw year (number) or undefined for "Alle".
 */
export function FiscalYearFilter({
  projektId,
  onChange,
  disabled,
}: {
  projektId?: number
  onChange: (jahr: number | undefined) => void
  disabled?: boolean
}) {
  const { t } = useI18n()
  const [selected, setSelected] = useState<string>(() => Cookies.get(COOKIE_KEY) ?? 'alle')

  const { data } = useQuery({
    queryKey: ['geschaeftsjahre', projektId],
    queryFn: () => get<GeschaeftsjahrStart[]>(`kundenportal/projekt/${projektId}/geschaeftsjahre`),
    enabled: !!projektId,
  })

  const gjahre: (Geschaeftsjahr | null)[] = [null, ...(data ? toGeschaeftsjahre(data) : [])]

  // Restore selection once list loads
  useEffect(() => {
    const cookie = Cookies.get(COOKIE_KEY)
    if (!cookie) return
    if (cookie === 'alle') return
    if (data?.some((g) => String(g.jahr) === cookie)) {
      onChange(parseInt(cookie, 10))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  function handleChange(value: string) {
    setSelected(value)
    if (value === 'alle') {
      Cookies.set(COOKIE_KEY, 'alle', COOKIE_OPTS)
      onChange(undefined)
    } else {
      Cookies.set(COOKIE_KEY, value, COOKIE_OPTS)
      onChange(parseInt(value, 10))
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground whitespace-nowrap">
        {selected === 'alle' ? t('Geschäftsjahre') : t('Geschäftsjahr')}
      </span>
      <Select value={selected} onValueChange={handleChange} disabled={disabled}>
        <SelectTrigger className="w-[220px]" aria-haspopup="listbox">
          <SelectValue placeholder={t('Geschäftsjahre')} />
        </SelectTrigger>
        <SelectContent>
          {gjahre.map((gj) =>
            gj === null ? (
              <SelectItem key="alle" value="alle">
                {t('Alle')}
              </SelectItem>
            ) : (
              <SelectItem key={gj.key} value={String(typeof gj.key === 'string' && gj.key.includes('/') ? gj.key.split('/')[1] : gj.key)}>
                {formatGeschaeftsjahrLabel(gj)}
              </SelectItem>
            )
          )}
        </SelectContent>
      </Select>
    </div>
  )
}

/** Convenience: GJ selection is part of the query keys; no extra invalidation needed. */
