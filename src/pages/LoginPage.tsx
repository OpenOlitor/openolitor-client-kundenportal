import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Cookies from 'js-cookie'
import { post, get } from '@/lib/api'
import { getConfig } from '@/lib/config'
import { useAuthStore } from '@/lib/auth'
import { useProjekt } from '@/lib/project'
import { wsLogin } from '@/lib/websocket'
import { showInfo, showError } from '@/lib/alerts'
import { useI18n } from '@/lib/i18n'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ErrorOverlay } from '@/components/ErrorOverlay'
import { SecondFactorInput, createSecondFactorDeadline } from '@/components/SecondFactorInput'
import { OtpQrCode } from '@/components/OtpQrCode'
import type { LoginResponse, Person, SecondFactorType } from '@/types'

const loginSchema = z.object({
  email: z.string().email(),
  passwort: z.string().min(1),
})

type LoginForm = z.infer<typeof loginSchema>

interface TwoFactorState {
  person: Person
  token: string
  otpSecret?: string
  secondFactorType: SecondFactorType
}

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { t } = useI18n()
  const config = getConfig()
  const projekt = useProjekt()
  const setUser = useAuthStore((s) => s.setUser)

  const [status, setStatus] = useState<'login' | 'otp' | 'email'>('login')
  const [twoFactorData, setTwoFactorData] = useState<TwoFactorState | null>(null)
  const [deadline, setDeadline] = useState<Date>(createSecondFactorDeadline())
  const [code, setCode] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })

  const msg = searchParams.get('msg')
  const maintenance = !!projekt?.maintenanceMode

  // 2FA countdown expiry (spec 3.2): 600 s → reset to login state
  useEffect(() => {
    if (status === 'login') return
    const timer = setInterval(() => {
      if (Date.now() >= deadline.getTime()) {
        setStatus('login')
        setTwoFactorData(null)
        setCode('')
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [status, deadline])

  /** Store the session and resolve the FULL user via auth/user — the login
   *  response's `person` is partial (backend 2.6.x omits `rolle` there). */
  async function establishSession(token: string, fallbackPerson: Person) {
    Cookies.set('XSRF-TOKEN', token)
    wsLogin(token)
    try {
      const { user } = await get<{ user: Person }>('auth/user')
      setUser(user)
    } catch {
      setUser(fallbackPerson)
    }
  }

  async function onSubmit(data: LoginForm) {
    try {
      const response = await post<LoginResponse>('auth/login', {
        email: data.email,
        passwort: data.passwort,
      })

      if ('status' in response && response.status === 'SecondFactorRequired') {
        setTwoFactorData({
          person: response.person,
          token: response.token,
          otpSecret: response.otpSecret,
          secondFactorType: response.secondFactorType,
        })
        setStatus(response.secondFactorType === 'otp' ? 'otp' : 'email')
        setDeadline(createSecondFactorDeadline())
        setCode('')
        return
      }

      if ('token' in response) {
        await establishSession(response.token, response.person)
        showInfo(t('Willkommen {{vorname}} {{name}}', { vorname: response.person.vorname, name: response.person.name }))
        setTimeout(() => navigate('/dashboard'), 1000)
      }
    } catch (e) {
      showError((e as Error).message)
    }
  }

  async function submitSecondFactor() {
    if (!twoFactorData || code.length < 6) return
    try {
      const response = await post<{ token: string; person: Person }>('auth/secondFactor', {
        code,
        token: twoFactorData.token,
      })
      await establishSession(response.token, response.person)
      showInfo(t('Willkommen {{vorname}} {{name}}', { vorname: response.person.vorname, name: response.person.name }))
      setTimeout(() => navigate('/dashboard'), 1000)
    } catch (e) {
      showError((e as Error).message)
    }
  }

  function backToLogin() {
    setStatus('login')
    setTwoFactorData(null)
    setCode('')
  }

  const envSubtitle =
    config.ENV === 'test' ? t('Testumgebung') : config.ENV === 'dev' ? t('Entwicklungsumgebung') : undefined

  return (
    <div className="mx-auto mt-12 max-w-md">
      {msg && (
        <div role="status" className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {msg}
        </div>
      )}
      <ErrorOverlay />

      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <div className="mb-1 flex items-baseline justify-between">
          <h1 className="text-2xl font-semibold">{t('Anmeldung')}</h1>
          {envSubtitle && <span className="text-xs font-medium text-muted-foreground">{envSubtitle}</span>}
        </div>

        {/* Project welcome banner (before the form) */}
        {projekt?.welcomeMessage1 && !maintenance && (
          <div className="mb-4" dangerouslySetInnerHTML={{ __html: projekt.welcomeMessage1 }} />
        )}

        {maintenance ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {t('Das Kundenportal ist gegenwärtig nicht verfügbar. Wir führen Unterhaltsarbeiten durch. Bitte versuchen Sie es später erneut.')}
          </div>
        ) : status === 'login' ? (
          <>
            {(config.ENV === 'test' || config.ENV === 'dev') && (
              <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                <p>
                  {t('Demo-Zugang')}: <code>konsument@openolitor.ch</code> / <code>kunde</code>
                </p>
                <p className="mt-1 text-xs">{t('Die Daten werden sporadisch zurückgesetzt.')}</p>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">{t('Email')}</Label>
                <Input id="email" type="email" autoComplete="username" {...register('email')} />
                {errors.email && <p className="text-xs text-destructive">{t('Ungültige Email')}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="passwort">{t('Passwort')}</Label>
                <Input id="passwort" type="password" autoComplete="current-password" {...register('passwort')} />
                {errors.passwort && <p className="text-xs text-destructive">{t('Passwort erforderlich')}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? t('Wird angemeldet…') : t('Anmelden')}
              </Button>
              <div className="text-center text-sm">
                <Link to="/passwordreset" className="text-primary hover:underline">
                  {t('Passwort vergessen?')}
                </Link>
              </div>
            </form>

            <div className="mt-6 text-right">
              <a href="/admin/#" className="text-xs text-muted-foreground hover:underline">
                {t('Login Administration')}
              </a>
            </div>
          </>
        ) : twoFactorData ? (
          <div className="space-y-4">
            {status === 'otp' && twoFactorData.otpSecret && (
              <OtpQrCode email={twoFactorData.person.email} secret={twoFactorData.otpSecret} />
            )}

            {status === 'email' && (
              <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                {t('Es wurde ein Zugangscode an ihre Email-Adresse {{email}} zugestellt.', {
                  email: twoFactorData.person.email,
                })}
              </div>
            )}

            <SecondFactorInput
              type={twoFactorData.secondFactorType}
              email={twoFactorData.person.email}
              deadline={deadline}
              onExpired={backToLogin}
              value={code}
              onChange={setCode}
            />

            <Button onClick={submitSecondFactor} className="w-full" disabled={code.length < 6}>
              {t('Bestätigen')}
            </Button>

            <button className="w-full text-sm text-primary hover:underline" onClick={backToLogin}>
              {t('Zugangscode erneut versenden')}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
