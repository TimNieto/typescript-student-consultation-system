// STAGE68_UI
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
        normalizedEmail.length > 254 ||
        !password || password.length > 256) {
      setError('Enter a valid email and password.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password
        })
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error ?? 'Unable to log in.')
        return
      }

      navigate('/admin', { replace: true })
    } catch {
      setError('Unable to connect. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="professor-login-title">
      <p className="eyebrow">Professor access</p>
      <h1 id="professor-login-title">Professor Login</h1>
      <p className="muted">
        Sign in to review and manage consultation requests.
      </p>

      <form onSubmit={submit}>
        <label>
          Email Address
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={event => setEmail(event.target.value)}
            maxLength={254}
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={event => setPassword(event.target.value)}
            maxLength={256}
            required
          />
        </label>

        {error && <p role="alert">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Log In'}
        </button>
      </form>

      <p className="auth-footer">
        <Link to="/">Return to student page</Link>
      </p>
    </section>
  )
}
