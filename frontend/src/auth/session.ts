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

export const WRONG_PASSWORD = "That email and password don't match."
export const LOCAL_TOKEN_KEY = 'accountable.localToken'

export interface Session {
  /** The current token, or null when signed out. */
  getToken(): Promise<string | null>
  signIn(credentials: Credentials): Promise<void>
  signOut(): Promise<void>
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
      })
      localStorage.setItem(LOCAL_TOKEN_KEY, token)
    },
    async signOut() {
      localStorage.removeItem(LOCAL_TOKEN_KEY)
    },
  }
}

export async function supabaseSession(url: string, publishableKey: string): Promise<Session> {
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(url, publishableKey, { auth: { persistSession: true, autoRefreshToken: true } })
  return {
    async getToken() {
      const { data } = await client.auth.getSession()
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
  }
}

export function sessionFor(settings: SignInSettings): Promise<Session> {
  return settings.auth === 'local'
    ? Promise.resolve(localSession())
    : supabaseSession(settings.supabase_url, settings.publishable_key)
}
