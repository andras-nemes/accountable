import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { ApiError } from './api/client'
import { AuthProvider } from './auth/AuthProvider'
import { RequireSignIn } from './auth/RequireSignIn'
import { AppShell, PageHeader } from './components/AppShell'
import { EmptyState } from './components/States'
import { ToastProvider } from './components/Toasts'
import { ContactPage } from './pages/ContactPage'
import { ContactsPage } from './pages/ContactsPage'
import { DashboardPage } from './pages/DashboardPage'
import { DealPage } from './pages/DealPage'
import { DealsPage } from './pages/DealsPage'
import { OrganizationPage } from './pages/OrganizationPage'
import { OrganizationsPage } from './pages/OrganizationsPage'
import { PipelinePage } from './pages/PipelinePage'

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        refetchOnWindowFocus: true,
        // Don't keep retrying a missing record; do retry once if the backend blinked.
        retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
      },
    },
  })
}

const queryClient = makeQueryClient()

const TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/organizations': 'Organizations',
  '/contacts': 'Contacts',
  '/deals': 'Deals',
  '/pipeline': 'Pipeline',
}

/** Names the browser tab after the section. */
function DocumentTitle() {
  const { pathname } = useLocation()
  useEffect(() => {
    const section = TITLES[`/${pathname.split('/')[1] ?? ''}`.replace(/\/$/, '') || '/'] ?? 'Accountable'
    document.title = section === 'Accountable' ? section : `${section} · Accountable`
  }, [pathname])
  return null
}

function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" />
      <div className="panel">
        <EmptyState>There's nothing at this address. Use the menu on the left to find your way.</EmptyState>
      </div>
    </>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RequireSignIn>
          <ToastProvider>
            <BrowserRouter>
              <DocumentTitle />
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="organizations" element={<OrganizationsPage />} />
                  <Route path="organizations/:id" element={<OrganizationPage />} />
                  <Route path="contacts" element={<ContactsPage />} />
                  <Route path="contacts/:id" element={<ContactPage />} />
                  <Route path="deals" element={<DealsPage />} />
                  <Route path="deals/:id" element={<DealPage />} />
                  <Route path="pipeline" element={<PipelinePage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </RequireSignIn>
      </AuthProvider>
    </QueryClientProvider>
  )
}
