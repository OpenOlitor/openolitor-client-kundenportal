import { useEffect, useState } from 'react'
import { useI18n } from '@/lib/i18n'
import { fromNow } from '@/lib/format'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const TEN_MINUTES_MS = 600_000

interface SecondFactorInputProps {
  type: 'otp' | 'email'
  email?: string
  deadline: Date
  onExpired: () => void
  value: string
  onChange: (code: string) => void
  id?: string
}

/**
 * 2FA code input with 10-minute countdown (spec 3.2 / 3.10).
 * Placeholder shows the relative remaining time; on expiry calls onExpired.
 */
export function SecondFactorInput({ type, email, deadline, onExpired, value, onChange, id = 'second-factor-code' }: SecondFactorInputProps) {
  const { t, lang } = useI18n()
  const [remaining, setRemaining] = useState('')

  useEffect(() => {
    function tick() {
      const ms = deadline.getTime() - Date.now()
      if (ms <= 0) {
        setRemaining('')
        onExpired()
        return
      }
      setRemaining(fromNow(deadline, lang.replace('_', '-')))
    }
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline, lang])

  const label = type === 'otp' ? t('Zugangscode (OTP)') : t('Zugangscode')

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {type === 'email' && email ? ` — ${email}` : ''}
      </Label>
      <Input
        id={id}
        inputMode="numeric"
        maxLength={6}
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        placeholder={t('Zugangscode - {{remaining}} läuft dieser Loginversuch ab', { remaining })}
      />
    </div>
  )
}

export function createSecondFactorDeadline(): Date {
  return new Date(Date.now() + TEN_MINUTES_MS)
}
