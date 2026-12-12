import { SessionUnavailable, supabaseSession } from './session'

const auth = {
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(),
}
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }))

afterEach(() => vi.clearAllMocks())

describe("Supabase's session", () => {
  it('gives the token, or null when signed out', async () => {
    const session = await supabaseSession('https://x.supabase.co', 'sb_publishable_x')
    auth.getSession.mockResolvedValueOnce({ data: { session: { access_token: 'a-token' } }, error: null })
    await expect(session.getToken()).resolves.toBe('a-token')
    auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null })
    await expect(session.getToken()).resolves.toBeNull()
  })

  it("says the session can't be read when renewing it fails, rather than that it's signed out", async () => {
    const session = await supabaseSession('https://x.supabase.co', 'sb_publishable_x')
    auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: new Error('Failed to fetch') })
    await expect(session.getToken()).rejects.toBeInstanceOf(SessionUnavailable)
  })

  it('treats a rejected refresh token as signed out', async () => {
    const session = await supabaseSession('https://x.supabase.co', 'sb_publishable_x')
    auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: { status: 400 } })
    await expect(session.getToken()).resolves.toBeNull()
  })

  it('hears when another tab signs out, and stops listening when told', async () => {
    const unsubscribe = vi.fn()
    let changed: (event: string) => void = () => {}
    auth.onAuthStateChange.mockImplementation((callback) => {
      changed = callback
      return { data: { subscription: { unsubscribe } } }
    })
    const session = await supabaseSession('https://x.supabase.co', 'sb_publishable_x')
    const listener = vi.fn()
    const stop = session.onSignedOut(listener)
    changed('TOKEN_REFRESHED')
    expect(listener).not.toHaveBeenCalled()
    changed('SIGNED_OUT')
    expect(listener).toHaveBeenCalledOnce()
    stop()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})
