import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signedIn } from '../test/render'
import { AuthContext, SESSION_ENDED, type AuthValue } from './context'
import { SignInRefused, WRONG_PASSWORD } from './session'
import { SignInPage } from './SignInPage'

const SUPABASE = {
  auth: 'supabase' as const,
  supabase_url: 'https://x.supabase.co',
  publishable_key: 'sb_publishable_x',
}
const LOCAL = {
  auth: 'local' as const,
  teammates: [
    { id: 'local-priya', name: 'Priya Shah' },
    { id: 'local-tom', name: 'Tom Ellis' },
    { id: 'local-ana', name: 'Ana Costa' },
  ],
}

function show(overrides: Partial<AuthValue>) {
  const auth = signedIn({ status: 'signedOut', person: null, ...overrides })
  render(
    <AuthContext.Provider value={auth}>
      <SignInPage />
    </AuthContext.Provider>,
  )
  return auth
}

describe('the sign-in screen', () => {
  it('asks for an email and password, with the email focused, and names the tab', () => {
    show({ settings: SUPABASE })
    expect(screen.getByRole('heading', { name: 'Accountable' })).toBeInTheDocument()
    expect(screen.getByText('Your sales, in one place.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveFocus()
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
    expect(document.title).toBe('Sign in · Accountable')
  })

  it('signs in with what was typed', async () => {
    const auth = show({ settings: SUPABASE })
    await userEvent.type(screen.getByLabelText('Email'), ' priya@halden.example ')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse{Enter}')
    expect(auth.signIn).toHaveBeenCalledWith({ email: 'priya@halden.example', password: 'correct horse' })
  })

  it('says a wrong password is wrong, clears the password and keeps the email', async () => {
    const signIn = vi.fn(async () => {
      throw new SignInRefused(WRONG_PASSWORD)
    })
    show({ settings: SUPABASE, signIn })
    await userEvent.type(screen.getByLabelText('Email'), 'priya@halden.example')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("That email and password don't match.")
    expect(screen.getByLabelText('Password')).toHaveValue('')
    expect(screen.getByLabelText('Email')).toHaveValue('priya@halden.example')
  })

  it('says Signing in… and holds the button while it signs in', async () => {
    let finish = () => {}
    const signIn = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    show({ settings: SUPABASE, signIn })
    await userEvent.type(screen.getByLabelText('Email'), 'priya@halden.example')
    await userEvent.type(screen.getByLabelText('Password'), 'pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled()
    finish()
    await waitFor(() => expect(signIn).toHaveBeenCalledOnce())
  })

  it('says when a session has ended', () => {
    show({ settings: SUPABASE, endedMessage: SESSION_ENDED })
    expect(screen.getByRole('alert')).toHaveTextContent('Your session has ended. Sign in again.')
  })

  it('lists the made-up teammates when signing in locally', async () => {
    const auth = show({ settings: LOCAL })
    expect(screen.getByText('Sign in as')).toBeInTheDocument()
    expect(screen.getByText('Local sign-in for development. No password needed.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
    const tom = screen.getByRole('button', { name: /Tom Ellis/ })
    expect(tom).toHaveTextContent('TE')
    expect(screen.getAllByRole('button')).toHaveLength(3)
    await userEvent.click(tom)
    expect(auth.signIn).toHaveBeenCalledWith({ teammateId: 'local-tom' })
  })
})
