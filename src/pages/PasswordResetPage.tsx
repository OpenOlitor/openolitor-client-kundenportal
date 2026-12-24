import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { post } from '@/lib/api'
import { showError } from '@/lib/alerts'
import { useI18n } from '@/lib/i18n'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ErrorOverlay } from '@/components/ErrorOverlay'

const schema = z.object({
  email: z.string().email(),
})

type FormData = z.infer<typeof schema>

export function PasswordResetPage() {
  const { t } = useI18n()
  const [submitted, setSubmitted] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormData) {
    try {
      await post('auth/passwordreset', { email: data.email })
      setSubmitted(true)
    } catch (e) {
      showError((e as Error).message)
    }
  }

  return (
    <div className="max-w-md mx-auto mt-12">
      <ErrorOverlay />
      <div className="rounded-lg border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-semibold mb-2">{t('Passwort vergessen?')}</h1>
        <p className="text-muted-foreground mb-4 text-sm">
          {t('Wenn Sie ihr Passwort vergessen haben, können Sie sich einen Reset-Link senden lassen.')}
        </p>

        {submitted ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
            {t('Ein Reset-Link wurde an Ihre Email-Adresse gesendet.')}
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="email">{t('Email')}</Label>
              <Input id="email" type="email" {...register('email')} />
              {errors.email && <p className="text-sm text-destructive mt-1">{t('Ungültige Email')}</p>}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {t('Passwort zurücksetzen')}
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
