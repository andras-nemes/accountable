import { api, ApiError, connectSession } from './client'

function answer(status: number, body: unknown = { message: 'Sign in to continue', fields: {} }) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  connectSession(
    async () => null,
    () => {},
  )
})

describe('the API client', () => {
  it('sends the token with every request', async () => {
    const fetchMock = answer(200, { ok: true })
    connectSession(
      async () => 'a-token',
      () => {},
    )
    await api('/organizations')
    await api('/organizations', { method: 'POST', body: { name: 'Kestrel' } })
    for (const [, init] of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect(init.headers).toMatchObject({ Authorization: 'Bearer a-token' })
    }
  })

  it('sends no token when signed out', async () => {
    const fetchMock = answer(200, { ok: true })
    await api('/settings')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).not.toHaveProperty('Authorization')
  })

  it('tells the sign-in provider when the token is refused', async () => {
    answer(401)
    const refused = vi.fn()
    connectSession(async () => 'old-token', refused)
    await expect(api('/dashboard')).rejects.toEqual(new ApiError(401, 'Sign in to continue'))
    expect(refused).toHaveBeenCalledOnce()
  })

  it("asks nothing when the session can't be read, and doesn't end it", async () => {
    const fetchMock = answer(200, { ok: true })
    const refused = vi.fn()
    connectSession(async () => {
      throw new Error('Renewing the session failed')
    }, refused)
    await expect(api('/dashboard')).rejects.toMatchObject({ status: 0, offline: true })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(refused).not.toHaveBeenCalled()
  })

  it("doesn't end the session for other errors", async () => {
    answer(404, { message: 'Not found', fields: {} })
    const refused = vi.fn()
    connectSession(async () => 'a-token', refused)
    await expect(api('/deals/9')).rejects.toBeInstanceOf(ApiError)
    expect(refused).not.toHaveBeenCalled()
  })
})
