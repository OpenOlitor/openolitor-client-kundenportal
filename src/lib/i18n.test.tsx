import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useI18n } from '@/lib/i18n'

describe('i18n', () => {
  it('translates keys using catalog', () => {
    function TestComponent() {
      const { t } = useI18n()
      return <div>{t('Anmeldung')}</div>
    }
    render(<TestComponent />)
    expect(screen.getByText('Login')).toBeInTheDocument()
  })

  it('interpolates params', () => {
    function TestComponent() {
      const { t } = useI18n()
      return <div>{t('Willkommen {{vorname}}', { vorname: 'Anna' })}</div>
    }
    render(<TestComponent />)
    expect(screen.getByText('Willkommen Anna')).toBeInTheDocument()
  })
})
