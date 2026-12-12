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
  const session = useRef<{ adapter: Session; settings: SignInSettings } | null>(null)
  const closing = useRef<Promise<void> | null>(null)
  const revision = useRef(0)

  const end = useCallback(
    (message: string | null) => {
      revision.current += 1
      queryClient.clear()
      setState((current) => ({
        ...current,
        settings: session.current?.settings ?? current.settings,
        status: 'signedOut',
        person: null,
        endedMessage: message,
      }))
    },
    [queryClient],
  )

  const close = useCallback(
    (message: string | null) => {
      if (closing.current) return closing.current
      end(message)
      const adapter = session.current?.adapter
      closing.current = Promise.resolve()
        .then(() => adapter?.signOut())
        .catch(() => {
          // The account view is already closed and the SDK handles local credential removal.
        })
        .finally(() => {
          closing.current = null
        })
      return closing.current
    },
    [end],
  )

  useEffect(() => {
    let cancelled = false
    let stopListening = () => {}
    async function start() {
      const checking = revision.current
      const current = () => !cancelled && checking === revision.current
      try {
        const existing = session.current
        const settings = existing?.settings ?? (await api<SignInSettings>('/settings', { public: true }))
        if (cancelled) return
        const chosen = existing?.adapter ?? (await sessionFor(settings))
        if (cancelled) return
        session.current = { adapter: chosen, settings }
        stopListening = chosen.onSignedOut(() => {
          if (!cancelled && !closing.current) end(SESSION_ENDED)
        })
        connectSession(
          () => chosen.getToken(),
          () => void close(SESSION_ENDED),
        )
        const token = await chosen.getToken()
        const person = token ? await api<Person>('/me') : null
        if (!current()) return
        setState({ status: person ? 'signedIn' : 'signedOut', person, settings, endedMessage: null, error: null })
      } catch (error) {
        if (!current()) return
        if (error instanceof ApiError && error.status === 401) return // already ended, with its message
        setState({ ...CHECKING, status: 'offline', error })
      }
    }
    void start()
    return () => {
      cancelled = true
      stopListening()
    }
  }, [attempt, close, end])

  const signIn = useCallback(async (credentials: Credentials) => {
    const adapter = session.current?.adapter
    if (!adapter) return
    await closing.current
    const signingIn = revision.current
    await adapter.signIn(credentials)
    const person = await api<Person>('/me')
    if (signingIn !== revision.current) return
    setState((current) => ({ ...current, status: 'signedIn', person, endedMessage: null }))
  }, [])

  const signOut = useCallback(() => close(null), [close])

  const retry = useCallback(() => {
    setState(CHECKING)
    setAttempt((n) => n + 1)
  }, [])

  const value = useMemo<AuthValue>(() => ({ ...state, signIn, signOut, retry }), [state, signIn, signOut, retry])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
