import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useAlertStore } from '@/lib/alerts'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * Global error boundary (spec 3.1.5): unexpected exceptions surface as
 * `error` alerts in the error overlay.
 */
export class GlobalErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    useAlertStore.getState().addAlert({
      type: 'error',
      msg: error.message || 'Unbekannter Fehler',
      details: info.componentStack ? [info.componentStack.trim()] : undefined,
    })
  }

  render() {
    // Keep rendering children so the overlay (and the rest of the UI) stays usable
    return this.props.children
  }
}
