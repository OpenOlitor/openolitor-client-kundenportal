import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { ForbiddenPage } from '@/pages/ForbiddenPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

describe('Utility pages', () => {
  it('renders forbidden page', () => {
    render(
      <BrowserRouter>
        <ForbiddenPage />
      </BrowserRouter>
    )
    expect(screen.getByText(/Access denied/i)).toBeInTheDocument()
  })

  it('renders 404 page', () => {
    render(
      <BrowserRouter>
        <NotFoundPage />
      </BrowserRouter>
    )
    expect(screen.getByText(/Error 404/i)).toBeInTheDocument()
  })
})
