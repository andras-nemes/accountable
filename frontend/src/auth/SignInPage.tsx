/**
 * The sign-in screen, at whatever address was asked for, so signing in goes straight there. With
 * Supabase it asks for an email and password; locally it lists the made-up teammates.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { Icon } from '../components/Icon'
import { useAuth } from './context'
import { initials } from './names'
import { SignInRefused, WRONG_PASSWORD, type Teammate } from './session'
import './signIn.css'

function Problem({ message }: { message: string | null }) {
  return (
    <div className="sign-in-problem" role="alert">
      {message && (
        <>
          <Icon name="alert" small />
          <span>{message}</span>
        </>
      )}
    </div>
  )
}

function PasswordForm({ onProblem }: { onProblem: (message: string | null) => void }) {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const emailId = useId()
  const passwordId = useId()
  const emailField = useRef<HTMLInputElement>(null)

  // The email field has the focus when the screen opens, as the spec asks.
  useEffect(() => emailField.current?.focus(), [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    onProblem(null)
    try {
      await signIn({ email: email.trim(), password })
    } catch (error) {
      onProblem(error instanceof SignInRefused ? WRONG_PASSWORD : errorMessage(error))
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <form className="sign-in-form" onSubmit={submit}>
      <div className="field">
        <label htmlFor={emailId}>Email</label>
        <input
          id={emailId}
          type="email"
          autoComplete="username"
          required
          ref={emailField}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={passwordId}>Password</label>
        <input
          id={passwordId}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <button type="submit" className="btn primary sign-in-button" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}

function LocalForm({ teammates, onProblem }: { teammates: Teammate[]; onProblem: (message: string | null) => void }) {
  const { signIn } = useAuth()
  const [busy, setBusy] = useState<string | null>(null)

  async function choose(teammate: Teammate) {
    setBusy(teammate.id)
    onProblem(null)
    try {
      await signIn({ teammateId: teammate.id })
    } catch (error) {
      onProblem(errorMessage(error))
      setBusy(null)
    }
  }

  return (
    <div className="sign-in-form">
      <p className="sign-in-as">Sign in as</p>
      <ul className="teammates">
        {teammates.map((teammate) => (
          <li key={teammate.id}>
            <button type="button" className="teammate" disabled={busy !== null} onClick={() => choose(teammate)}>
              <span className="avatar" aria-hidden="true">
                {initials(teammate.name)}
              </span>
              <span>{busy === teammate.id ? 'Signing in…' : teammate.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="sign-in-note">Local sign-in for development. No password needed.</p>
    </div>
  )
}

export function SignInPage() {
  const { settings, endedMessage } = useAuth()
  const [problem, setProblem] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'Sign in · Accountable'
  }, [])

  return (
    <main className="sign-in-page">
      <div className="sign-in-panel">
        <h1 className="sign-in-name">Accountable</h1>
        <p className="sign-in-tagline">Your sales, in one place.</p>
        <Problem message={problem ?? endedMessage} />
        {settings?.auth === 'local' ? (
          <LocalForm teammates={settings.teammates} onProblem={setProblem} />
        ) : (
          <PasswordForm onProblem={setProblem} />
        )}
      </div>
    </main>
  )
}
