import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { post } from '@/lib/api'
import { getConfig } from '@/lib/config'
import { useAuthStore } from '@/lib/auth'
import { useProjekt } from '@/lib/project'
import { useI18n } from '@/lib/i18n'
import { wsLogout } from '@/lib/websocket'
import { showInfo, showError } from '@/lib/alerts'
import { passwordStrength } from '@/lib/format'
import type { SecondFactorType } from '@/types'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SecondFactorInput, createSecondFactorDeadline } from '@/components/SecondFactorInput'
import { OtpQrCode } from '@/components/OtpQrCode'
import { ErrorOverlay } from '@/components/ErrorOverlay'

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^a-zA-Z]).*$/

const changePwSchema = z
  .object({
    alt: z.string().min(1),
    neu: z.string().min(6).max(50).regex(passwordRegex),
    neuConfirmed: z.string().min(1),
  })
  .refine((data) => data.neu === data.neuConfirmed, {
    message: 'Passworteingabe stimmt nicht überein',
    path: ['neuConfirmed'],
  })

type ChangePwForm = z.infer<typeof changePwSchema>

type StatusResponse = { status: 'Ok' } | {
  status: 'SecondFactorRequired'
  secondFactorType: SecondFactorType
  token: string
  person: { email: string }
}

/** Change-password modal (spec 3.10.1) with inline 2FA confirmation. */
function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const config = getConfig()
  const [secondFactor, setSecondFactor] = useState<{ type: SecondFactorType; token: string; email?: string } | null>(null)
  const [deadline, setDeadline] = useState<Date>(createSecondFactorDeadline())
  const [code, setCode] = useState('')

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePwForm>({ resolver: zodResolver(changePwSchema) })

  const neuValue = watch('neu') || ''
  const strength = passwordStrength(neuValue)

  function resetModal() {
    setSecondFactor(null)
    setCode('')
    reset()
  }

  async function submitPw(data: ChangePwForm, secondFactorAuth?: { token: string; code: string }) {
    const response = await post<StatusResponse>('auth/passwd', {
      alt: data.alt,
      neu: data.neu,
      neuConfirmed: data.neuConfirmed,
      ...(secondFactorAuth ? { secondFactorAuth } : {}),
    })

    if ('status' in response && response.status === 'SecondFactorRequired') {
      setSecondFactor({ type: response.secondFactorType, token: response.token, email: response.person?.email })
      setDeadline(createSecondFactorDeadline())
      setCode('')
      return false
    }
    return true
  }

  async function onSubmit(data: ChangePwForm) {
    try {
      const ok = await submitPw(data)
      if (ok) onPasswordChanged()
    } catch (e) {
      showError((e as Error).message)
    }
  }

  async function submitWithCode() {
    if (!secondFactor || code.length < 6) return
    try {
      const values = watch()
      const ok = await submitPw(values, { token: secondFactor.token, code })
      if (ok) onPasswordChanged()
    } catch (e) {
      showError((e as Error).message)
    }
  }

  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)

  function onPasswordChanged() {
    showInfo(t('Passwort wurde erfolgreich geändert, Sie werden automatisch ausgelogged.'))
    resetModal()
    onClose()
    logout()
    wsLogout()
    setTimeout(() => {
      navigate(
        '/login?msg=Passwort wurde erfolgreich geändert, Sie wurden automatisch ausgelogged. Bitte loggen Sie sich mit dem neuen Passwort erneut an.'
      )
    }, 1000)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { resetModal(); onClose() } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('Passwort wechseln')}</DialogTitle>
          <DialogDescription>
            {config.ENV === 'test' ? t('In der Testumgebung ist das Ändern des Passworts deaktiviert.') : undefined}
          </DialogDescription>
        </DialogHeader>

        {!secondFactor ? (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="alt">{t('Aktuelles Passwort')}</Label>
              <Input id="alt" type="password" {...register('alt')} />
              {errors.alt && <p className="text-xs text-destructive">{t('Erforderlich')}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="neu">{t('Neues Passwort')}</Label>
              <Input id="neu" type="password" {...register('neu')} />
              {errors.neu && <p className="text-xs text-destructive">{errors.neu.message}</p>}
              <Progress value={strength} className="h-2" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="neuConfirmed">{t('Passwort wiederholen')}</Label>
              <Input id="neuConfirmed" type="password" {...register('neuConfirmed')} />
              {errors.neuConfirmed && <p className="text-xs text-destructive">{errors.neuConfirmed.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                {t('Abbrechen')}
              </Button>
              <Button type="submit" disabled={isSubmitting || config.ENV === 'test'}>
                {t('Passwort wechseln')}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="space-y-4">
            <SecondFactorInput
              type={secondFactor.type}
              email={secondFactor.email}
              deadline={deadline}
              onExpired={() => {
                setSecondFactor(null)
                setCode('')
                showError(t('Der Loginversuch ist abgelaufen. Bitte erneut versuchen.'))
              }}
              value={code}
              onChange={setCode}
            />
            <DialogFooter>
              <Button onClick={submitWithCode} disabled={code.length < 6}>
                {t('Bestätigen')}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** OTP secret reset modal (spec 3.10.3): step 1 code → new secret QR → step 2 confirm. */
function ResetOtpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const [step, setStep] = useState<1 | 2>(1)
  const [currentCode, setCurrentCode] = useState('')
  const [newCode, setNewCode] = useState('')
  const [secret, setSecret] = useState('')
  const [confirmToken, setConfirmToken] = useState('')
  const [personEmail, setPersonEmail] = useState('')

  async function requestSecret() {
    try {
      const res = await post<{ person: { email: string }; otpSecret: string; token: string }>(
        'auth/otp/requestSecret',
        { code: currentCode }
      )
      setSecret(res.otpSecret)
      setConfirmToken(res.token)
      setPersonEmail(res.person.email)
      setStep(2)
    } catch (e) {
      showError((e as Error).message)
    }
  }

  async function changeSecret() {
    try {
      await post('auth/otp/changeSecret', { code: newCode, token: confirmToken })
      showInfo(t('OTP Passwort Erfolgreich zurückgesetzt'))
      resetModal()
      onClose()
    } catch (e) {
      showError((e as Error).message)
    }
  }

  function resetModal() {
    setStep(1)
    setCurrentCode('')
    setNewCode('')
    setSecret('')
    setConfirmToken('')
    setPersonEmail('')
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { resetModal(); onClose() } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('OTP Secret zurücksetzen')}</DialogTitle>
        </DialogHeader>

        {step === 1 ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('Geben Sie den aktuellen OTP-Code ein, um ein neues Secret zu erhalten.')}</p>
            <Input
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={currentCode}
              onChange={(e) => setCurrentCode(e.target.value.replace(/\D/g, ''))}
              placeholder={t('Zugangscode')}
            />
            <DialogFooter>
              <Button onClick={requestSecret} disabled={currentCode.length < 6}>
                {t('Weiter')}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            <OtpQrCode email={personEmail} secret={secret} />
            <Input
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.replace(/\D/g, ''))}
              placeholder={t('Zugangscode aus neuer App')}
            />
            <DialogFooter>
              <Button onClick={changeSecret} disabled={newCode.length < 6}>
                {t('Bestätigen')}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function LoginSettingsPage() {
  const { t } = useI18n()
  const user = useAuthStore((s) => s.user)
  const projekt = useProjekt()
  const [pwOpen, setPwOpen] = useState(false)
  const [otpOpen, setOtpOpen] = useState(false)

  // 2FA settings state (spec 3.10.2)
  const roleForced = !!user && !!projekt?.twoFactorAuthentication?.[user.rolle]
  const effectiveEnabled =
    !!user && (user.secondFactorType !== undefined || roleForced)
  const defaultType: SecondFactorType =
    user?.secondFactorType ?? projekt?.defaultSecondFactorType ?? 'otp'

  const [enabled, setEnabled] = useState(effectiveEnabled)
  const [type, setType] = useState<SecondFactorType>(defaultType)
  const [saving, setSaving] = useState(false)
  const [sf, setSf] = useState<{ type: SecondFactorType; token: string; email?: string } | null>(null)
  const [deadline, setDeadline] = useState<Date>(createSecondFactorDeadline())
  const [code, setCode] = useState('')

  useEffect(() => {
    setEnabled(effectiveEnabled)
    setType(defaultType)
  }, [effectiveEnabled, defaultType])

  async function saveSettings(secondFactorAuth?: { token: string; code: string }) {
    if (!user) return
    setSaving(true)
    try {
      const response = await post<StatusResponse>('auth/user/settings', {
        secondFactorEnabled: enabled,
        secondFactorType: enabled ? type : undefined,
        ...(secondFactorAuth ? { secondFactorAuth } : {}),
      })
      if ('status' in response && response.status === 'SecondFactorRequired') {
        setSf({ type: response.secondFactorType, token: response.token, email: response.person?.email })
        setDeadline(createSecondFactorDeadline())
        setCode('')
        return
      }
      showInfo(t('Einstellungen erfolgreich gespeichert'))
      setSf(null)
    } catch {
      showError(t('Einstellungen konnten nicht gespeichert werden'))
    } finally {
      setSaving(false)
    }
  }

  async function saveWithCode() {
    if (!sf || code.length < 6) return
    await saveSettings({ token: sf.token, code })
  }

  if (!user || user.rolle === 'Guest') {
    return <div className="p-8 text-center">{t('Bitte anmelden')}</div>
  }

  const showOtpBlock = enabled && type === 'otp'

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <ErrorOverlay />
      <h1 className="text-2xl font-semibold">{t('Anmelde-Einstellungen')}</h1>

      {/* 1. Passwort */}
      <section className="rounded-lg border bg-card p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-medium">{t('Passwort')}</h2>
        <Button onClick={() => setPwOpen(true)}>{t('Passwort wechseln')}</Button>
      </section>

      {/* 2. Zwei-Faktor-Authentisierung */}
      <section className="rounded-lg border bg-card p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-medium">{t('Zwei-Faktor-Authentisierung')}</h2>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="2fa-switch">
              {enabled ? t('Ja') : t('Nein')}
              {roleForced && (
                <span className="ml-2 text-xs text-muted-foreground">({t('durch das Projekt vorgegeben')})</span>
              )}
            </Label>
            <Switch
              id="2fa-switch"
              checked={enabled}
              disabled={roleForced}
              onCheckedChange={setEnabled}
            />
          </div>

          {enabled && (
            <div className="space-y-1.5">
              <Label>{t('Zwei-Faktor-Authentierungstyp')}</Label>
              <Select value={type} onValueChange={(v) => setType(v as SecondFactorType)}>
                <SelectTrigger className="w-full sm:w-[260px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="otp">{t('One-Time-Password (OTP)')}</SelectItem>
                  <SelectItem value="email">{t('E-Mail')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <Button onClick={() => saveSettings()} disabled={saving}>
            {saving ? t('Wird gespeichert…') : t('Einstellungen Speichern')}
          </Button>

          {sf && (
            <div className="space-y-3 rounded-md border p-3">
              <SecondFactorInput
                type={sf.type}
                email={sf.email}
                deadline={deadline}
                onExpired={() => {
                  setSf(null)
                  setCode('')
                  showError(t('Der Loginversuch ist abgelaufen. Bitte erneut versuchen.'))
                }}
                value={code}
                onChange={setCode}
                id="settings-2fa-code"
              />
              <Button onClick={saveWithCode} disabled={code.length < 6}>
                {t('Bestätigen')}
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* 3. OTP */}
      {showOtpBlock && (
        <section className="rounded-lg border bg-card p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-medium">{t('One-Time-Passwort (OTP)')}</h2>
          <Button variant="outline" onClick={() => setOtpOpen(true)}>
            {t('OTP Secret zurücksetzen')}
          </Button>
        </section>
      )}

      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
      <ResetOtpModal open={otpOpen} onClose={() => setOtpOpen(false)} />
    </div>
  )
}
