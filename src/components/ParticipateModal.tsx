import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { post } from '@/lib/api'
import { useAuthStore } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { showInfo, showError } from '@/lib/alerts'
import type { Arbeitsangebot, Arbeitseinsatz } from '@/types'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface ParticipateModalProps {
  offer: Arbeitsangebot
  existing?: Arbeitseinsatz | null
  onClose: () => void
}

/**
 * Participate / edit modal (spec 3.9.2 + 7.8).
 * Sign-up: default 1 person; cap = vacancies when !mehrPersonenOk, unbounded otherwise.
 * Edit: cap = vacancies + own current registration.
 */
export function ParticipateModal({ offer, existing, onClose }: ParticipateModalProps) {
  const { t } = useI18n()
  const user = useAuthStore((s) => s.user)
  const queryClient = useQueryClient()

  const vacancies = offer.anzahlPersonen - offer.anzahlEingeschriebene
  // Normalised quirk #2: mehrPersonenOk → sane unbounded default instead of MAX typo
  const maxPersons = offer.mehrPersonenOk
    ? existing
      ? vacancies + existing.anzahlPersonen
      : 999
    : vacancies + (existing?.anzahlPersonen ?? 0)

  const [anzahlPersonen, setAnzahlPersonen] = useState(existing?.anzahlPersonen ?? 1)
  const [bemerkungen, setBemerkungen] = useState(existing?.bemerkungen ?? '')
  const [contactPermission, setContactPermission] = useState(
    existing?.contactPermission ?? user?.contactPermission ?? false
  )

  const invalid = anzahlPersonen < 1 || (!offer.mehrPersonenOk && anzahlPersonen > maxPersons)

  const mutation = useMutation({
    mutationFn: () => {
      if (existing) {
        return post(`kundenportal/arbeitseinsaetze/${existing.id}`, {
          ...existing,
          bemerkungen,
          anzahlPersonen,
          contactPermission,
        })
      }
      return post('kundenportal/arbeitsangebote', {
        arbeitsangebotId: offer.id,
        anzahlPersonen,
        bemerkungen,
        contactPermission,
        kundeId: user?.kundeId,
        personId: user?.id,
      })
    },
    onSuccess: () => {
      showInfo(existing ? t('Arbeitseinsatz erfolgreich verändert.') : t('Erfolgreich in Arbeitsangebot eingeschrieben'))
      queryClient.invalidateQueries({ queryKey: ['arbeitseinsaetze'] })
      queryClient.invalidateQueries({ queryKey: ['arbeitsangebote'] })
      onClose()
    },
    onError: (e) => {
      showError(t('Das Einschreiben war nicht erfolgreich: {{status}}: {{statusText}}', {
        status: 'Error',
        statusText: (e as Error).message,
      }))
    },
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {existing ? t('Arbeitseinsatz bearbeiten') : t('Bei Arbeitsangebot teilnehmen')}
          </DialogTitle>
          <DialogDescription>
            {offer.titel}
            {offer.ort ? ` · ${offer.ort}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="persons">{t('Anzahl Personen')}</Label>
            <Input
              id="persons"
              type="number"
              min={1}
              max={offer.mehrPersonenOk ? undefined : maxPersons}
              value={anzahlPersonen}
              onChange={(e) => setAnzahlPersonen(Number(e.target.value))}
            />
            {!offer.mehrPersonenOk && (
              <p className="text-xs text-muted-foreground">
                {t('Max. {{max}} Plätze verfügbar', { max: maxPersons })}
              </p>
            )}
            {invalid && (
              <p className="text-xs text-destructive">{t('Ungültige Anzahl Personen')}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bemerkungen">{t('Bemerkungen')}</Label>
            <textarea
              id="bemerkungen"
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              value={bemerkungen}
              onChange={(e) => setBemerkungen(e.target.value)}
            />
          </div>

          <div className="flex items-start gap-2">
            <Checkbox
              id="contactPermission"
              checked={contactPermission}
              onCheckedChange={(v) => setContactPermission(v === true)}
            />
            <div className="space-y-0.5">
              <Label htmlFor="contactPermission">{t('Kontaktfreigabe')}</Label>
              <p className="text-xs text-muted-foreground">
                {t('Wenn Sie diese Option ankreuzen, werden Ihr Name und Ihre E-Mail an andere Personen in derselben Schicht weitergegeben. Der Standardwert kann im Benutzermenü geändert werden (oben rechts auf dem Hauptbildschirm)')}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('Abbrechen')}
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={invalid || mutation.isPending}>
            {existing ? t('Speichern') : t('Verbindlich Einschreiben')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
