import { QRCodeSVG } from 'qrcode.react'
import { buildOtpAuthUri } from '@/lib/format'
import { useI18n } from '@/lib/i18n'

/**
 * OTP enrolment QR (spec 3.2 / 5.3): 200 px, otpauth URI, app hints.
 */
export function OtpQrCode({ email, secret }: { email: string; secret: string }) {
  const { t } = useI18n()
  const uri = buildOtpAuthUri(window.location.hostname, email, secret)

  return (
    <div className="space-y-2">
      <p className="text-sm">{t('Scannen Sie den QR-Code mit einer Authenticator-App (z.B. FreeOTP oder andOTP):')}</p>
      <div className="flex justify-center">
        <QRCodeSVG value={uri} size={200} />
      </div>
      <p className="break-all text-center font-mono text-xs text-muted-foreground">{uri}</p>
    </div>
  )
}
