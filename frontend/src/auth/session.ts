/**
 * The two ways to sign in, behind one interface. With Supabase, its own client signs in with a
 * password, keeps the session in the browser and renews it; it's loaded only when needed, so
 * `npm run dev` and the tests never load it. Locally, a made-up teammate's token from the backend
 * is kept in local storage.
 */
import { api } from '../api/client'

export type Teammate = { id: string; name: string }

export type SignInSettings =
  { auth: 'local'; teammates: Teammate[] } | { auth: 'supabase'; supabase_url: string; publishable_key: string }

export type Credentials = { email: string; password: string } | { teammateId: string }

/** A sign-in the person can fix by typing again, such as a wrong password. */
export class SignInRefused extends Error {}

/** The session couldn't be read just now, such as when renewing it failed on a bad connection.
 * It may still be good, so it isn't treated as signed out. */
export class SessionUnavailable extends Error {}

export const WRONG_PASSWORD = "That email and password don't match."
export const LOCAL_TOKEN_KEY = 'accountable.localToken'

export interface Session {
  /** The current token, or null when signed out. Throws SessionUnavailable when it can't tell. */
  getToken(): Promise<string | null>
  signIn(credentials: Credentials): Promise<void>
  signOut(): Promise<void>
  /** Calls back when the underlying session ends. Returns a function that stops listening. */
  onSignedOut(listener: () => void): () => void
}

function readLocalToken(): string | null {
  try {
    return localStorage.getItem(LOCAL_TOKEN_KEY)
  } catch {
    return null
  }
}

export function localSession(): Session {
  return {
    async getToken() {
      return readLocalToken()
    },
    async signIn(credentials) {
      if (!('teammateId' in credentials)) throw new SignInRefused('Choose a teammate')
      const { token } = await api<{ token: string }>('/local-sign-in', {
        method: 'POST',
        body: { user_id: credentials.teammateId },
        public: true,
      })
      localStorage.setItem(LOCAL_TOKEN_KEY, token)
    },
    async signOut() {
      localStorage.removeItem(LOCAL_TOKEN_KEY)
    },
    onSignedOut(listener) {
      // Another tab's change to local storage fires this event here.
      const onStorage = (event: StorageEvent) => {
        if ((event.key === LOCAL_TOKEN_KEY || event.key === null) && !readLocalToken()) listener()
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },
  }
}

export async function supabaseSession(url: string, publishableKey: string): Promise<Session> {
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(url, publishableKey, { auth: { persistSession: true, autoRefreshToken: true } })
  return {
    async getToken() {
      const { data, error } = await client.auth.getSession()
      if (error && (!error.status || error.status === 429 || error.status >= 500)) {
        throw new SessionUnavailable(error.message)
      }
      return data.session?.access_token ?? null
    },
    async signIn(credentials) {
      if (!('email' in credentials)) throw new SignInRefused(WRONG_PASSWORD)
      const { error } = await client.auth.signInWithPassword(credentials)
      if (error) throw error.status === 400 ? new SignInRefused(WRONG_PASSWORD) : error
    },
    async signOut() {
      await client.auth.signOut({ scope: 'local' })
    },
    onSignedOut(listener) {
      // Supabase's client tells every tab when the session it shares ends.
      const { data } = client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') listener()
      })
      return () => data.subscription.unsubscribe()
    },
  }
}

export function sessionFor(settings: SignInSettings): Promise<Session> {
  return settings.auth === 'local'
    ? Promise.resolve(localSession())
    : supabaseSession(settings.supabase_url, settings.publishable_key)
}
