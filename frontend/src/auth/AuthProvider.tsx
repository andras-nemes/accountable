/**
 * Signing in and out. It asks the backend how to sign in (Supabase or local), picks the session,
 * and loads who's signed in from `/api/me`. A refused token ends the session with a message;
 * signing out clears every cached record from the browser.
 */
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, connectSession } from '../api/client'
import { AuthContext, SESSION_ENDED, type AuthStatus, type AuthValue, type Person } from './context'
import { sessionFor, type Credentials, type Session, type SignInSettings } from './session'

type State = {
  status: AuthStatus
  person: Person | null
  settings: SignInSettings | null
  endedMessage: string | null
  error: unknown
}

const CHECKING: State = { status: 'checking', person: null, settings: null, endedMessage: null, error: null }

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<State>(CHECKING)
  const [attempt, setAttempt] = useState(0)
  const session = useRef<Session | null>(null)

  const end = useCallback(
    (message: string | null) => {
      queryClient.clear()
      setState((current) => ({ ...current, status: 'signedOut', person: null, endedMessage: message }))
    },
    [queryClient],
  )

  useEffect(() => {
    let cancelled = false
    async function start() {
      try {
        const settings = await api<SignInSettings>('/settings')
        // Kept straight away, so a session refused on the next request still shows the right
        // sign-in screen (the teammates when signing in locally).
        if (!cancelled) setState((current) => ({ ...current, settings }))
        const chosen = await sessionFor(settings)
        session.current = chosen
        connectSession(
          () => chosen.getToken(),
          () => {
            void chosen.signOut()
            end(SESSION_ENDED)
          },
        )
        const token = await chosen.getToken()
        const person = token ? await api<Person>('/me') : null
        if (cancelled) return
        setState({ status: person ? 'signedIn' : 'signedOut', person, settings, endedMessage: null, error: null })
      } catch (error) {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 401) return // already ended, with its message
        setState({ ...CHECKING, status: 'offline', error })
      }
    }
    void start()
    return () => {
      cancelled = true
    }
  }, [attempt, end])

  const signIn = useCallback(async (credentials: Credentials) => {
    if (!session.current) return
    await session.current.signIn(credentials)
    const person = await api<Person>('/me')
    setState((current) => ({ ...current, status: 'signedIn', person, endedMessage: null }))
  }, [])

  const signOut = useCallback(async () => {
    await session.current?.signOut()
    end(null)
  }, [end])

  const retry = useCallback(() => {
    setState(CHECKING)
    setAttempt((n) => n + 1)
  }, [])

  const value = useMemo<AuthValue>(() => ({ ...state, signIn, signOut, retry }), [state, signIn, signOut, retry])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
