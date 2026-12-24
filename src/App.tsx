import { createBrowserRouter, RouterProvider, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useAuthStore, isMember } from '@/lib/auth'
import { startWs, stopWs, wsLogout } from '@/lib/websocket'
import { useAlertStore } from '@/lib/alerts'
import { ProjectProvider } from '@/lib/project'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useWsInvalidations } from '@/hooks/useWsInvalidations'
import { GlobalErrorBoundary } from '@/components/GlobalErrorBoundary'
import { Layout } from '@/components/layout/Layout'
import { WelcomeDialog } from '@/components/WelcomeDialog'
import { Analytics } from '@/components/Analytics'
import { LoginPage } from '@/pages/LoginPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { LoginSettingsPage } from '@/pages/LoginSettingsPage'
import { PasswordResetPage } from '@/pages/PasswordResetPage'
import { ActivatePage } from '@/pages/ActivatePage'
import { LogoutPage } from '@/pages/LogoutPage'
import { ForbiddenPage } from '@/pages/ForbiddenPage'
import { PublicLieferplanungenPage } from '@/pages/PublicLieferplanungenPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
})

function BootPlaceholder() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="rounded-lg border bg-card p-8 shadow-sm text-center max-w-md">
        <h1 className="text-xl font-semibold mb-2">Wir sind gleich bereit…</h1>
        <p className="text-sm text-muted-foreground">Die Anwendung wird geladen.</p>
      </div>
    </div>
  )
}

function GuestRoute() {
  const user = useAuthStore((s) => s.user)
  const isLoading = useAuthStore((s) => s.isLoading)
  if (isLoading) return <BootPlaceholder />
  if (isMember(user)) return <Navigate to="/dashboard" replace />
  return <Outlet />
}

function MemberRoute() {
  const user = useAuthStore((s) => s.user)
  const isLoading = useAuthStore((s) => s.isLoading)
  if (isLoading) return <BootPlaceholder />
  if (!isMember(user)) return <Navigate to="/login" replace />
  return <Outlet />
}

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <>
        <SessionExpiryBridge />
        <Outlet />
      </>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      // /forbidden is reachable regardless of auth state — it is where
      // unauthorized (logged-in) users land (spec 05 §5.2). Keeping it inside
      // GuestRoute caused a redirect ping-pong with MemberRoute.
      { path: 'forbidden', element: <ForbiddenPage /> },
      // Public page (spec 3.13): must work WITHOUT login, but also for
      // logged-in members — it is shared as a plain link (e.g. from the
      // Verein website), and the endpoint answers 200 with a session too.
      { path: 'open/lastlieferplanungen', element: <PublicLieferplanungenPage /> },
      {
        element: <GuestRoute />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'passwordreset', element: <PasswordResetPage /> },
          { path: 'zugangaktivieren', element: <ActivatePage /> },
        ],
      },
      {
        element: <MemberRoute />,
        children: [
          {
            element: <Layout />,
            children: [
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'login_settings', element: <LoginSettingsPage /> },
            ],
          },
          { path: 'logout', element: <LogoutPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

function SessionExpiryBridge() {
  const navigate = useNavigate()
  const logout = useAuthStore((s) => s.logout)

  useEffect(() => {
    function onExpired() {
      useAlertStore.getState().removeAll()
      logout()
      wsLogout()
      navigate('/logout')
    }
    window.addEventListener('oo:sessionExpired', onExpired)
    return () => window.removeEventListener('oo:sessionExpired', onExpired)
  }, [navigate, logout])

  return null
}

function AppInitializer() {
  const resolveSession = useAuthStore((s) => s.resolveSession)

  useEffect(() => {
    resolveSession()
  }, [resolveSession])

  useEffect(() => {
    startWs()
    return () => stopWs()
  }, [])

  useWsInvalidations()

  return (
    <ProjectProvider>
      <TooltipProvider delayDuration={200}>
        <GlobalErrorBoundary>
          <RouterProvider router={router} />
        </GlobalErrorBoundary>
        <WelcomeDialog />
        <Analytics />
      </TooltipProvider>
    </ProjectProvider>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppInitializer />
    </QueryClientProvider>
  )
}
