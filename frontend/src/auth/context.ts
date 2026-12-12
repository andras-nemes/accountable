/** Who's signed in, for any component: `useAuth()`. The provider is in `AuthProvider.tsx`. */
import { createContext, useContext } from 'react'
import type { Credentials, SignInSettings } from './session'

export type Person = { id: string; email: string; name: string }

export type AuthStatus = 'checking' | 'offline' | 'signedOut' | 'signedIn'

export interface AuthValue {
  status: AuthStatus
  person: Person | null
  settings: SignInSettings | null
  /** Shown on the sign-in screen when a session ended without signing out. */
  endedMessage: string | null
  /** Why Accountable couldn't be reached, when status is offline. */
  error: unknown
  signIn(credentials: Credentials): Promise<void>
  signOut(): Promise<void>
  retry(): void
}

export const SESSION_ENDED = 'Your session has ended. Sign in again.'

export const AuthContext = createContext<AuthValue | null>(null)

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth needs an AuthProvider above it')
  return value
}
