import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { post } from '@/lib/api'
import { showInfo, showError } from '@/lib/alerts'
import { useI18n } from '@/lib/i18n'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ErrorOverlay } from '@/components/ErrorOverlay'

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^a-zA-Z]).*$/

const schema = z.object({
  neu: z.string().min(6).max(50).regex(passwordRegex, 'Passwort muss Klein-, Grossbuchstaben und Zahl/Symbol enthalten'),
  neuConfirmed: z.string().min(1),
}).refine((data) => data.neu === data.neuConfirmed, {
  message: 'Passworteingabe stimmt nicht überein',
  path: ['neuConfirmed'],
})

type FormData = z.infer<typeof schema>

export function ActivatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const { t } = useI18n()
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  const neuValue = watch('neu') || ''
  const strength = Math.min(
    (neuValue.length >= 6 ? 25 : 0) +
      (/[a-z]/.test(neuValue) ? 25 : 0) +
      (/[A-Z]/.test(neuValue) ? 25 : 0) +
      (/[^a-zA-Z]/.test(neuValue) ? 25 : 0),
    100
  )

  async function onSubmit(data: FormData) {
    try {
      await post('auth/zugangaktivieren', {
        neu: data.neu,
        neuConfirmed: data.neuConfirmed,
        token,
      })
      setSuccess(true)
      showInfo(t('Das Passwort wurde erfolgreich gesetzt. Sie können sich nun anmelden.'))
      setTimeout(() => navigate('/login'), 1500)
    } catch (e) {
      showError((e as Error).message)
    }
  }

  return (
    <div className="max-w-md mx-auto mt-12">
      <ErrorOverlay />
      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-semibold mb-4">{t('Passwort setzen und Zugang aktivieren')}</h1>

        {success ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
            {t('Das Passwort wurde erfolgreich gesetzt. Sie können sich nun anmelden.')}
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="neu">{t('Passwort')}</Label>
              <Input id="neu" type="password" {...register('neu')} />
              {errors.neu && <p className="text-sm text-destructive mt-1">{errors.neu.message}</p>}
              <div className="mt-2 h-2 bg-gray-200 rounded overflow-hidden">
                <div
                  className="h-full transition-all duration-300 bg-primary"
                  style={{ width: `${strength}%` }}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="neuConfirmed">{t('Passwort wiederholen')}</Label>
              <Input id="neuConfirmed" type="password" {...register('neuConfirmed')} />
              {errors.neuConfirmed && (
                <p className="text-sm text-destructive mt-1">{errors.neuConfirmed.message}</p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {t('Passwort setzen')}
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
