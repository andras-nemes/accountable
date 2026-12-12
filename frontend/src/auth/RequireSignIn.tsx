/**
 * The gate in front of the app: only the page's background while Accountable checks whether
 * you're signed in, the sign-in screen when you aren't, and the app when you are.
 */
import type { ReactNode } from 'react'
import { ErrorState } from '../components/States'
import { useAuth } from './context'
import { SignInPage } from './SignInPage'

export function RequireSignIn({ children }: { children: ReactNode }) {
  const { status, error, retry } = useAuth()
  if (status === 'checking') return <div className="auth-checking" aria-busy="true" />
  if (status === 'offline') {
    return (
      <main className="sign-in-page">
        <div className="sign-in-panel">
          <ErrorState error={error} onRetry={retry} />
        </div>
      </main>
    )
  }
  if (status === 'signedOut') return <SignInPage />
  return children
}
