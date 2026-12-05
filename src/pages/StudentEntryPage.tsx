// STAGE68_UI
import { validateIdentity } from '../../shared/validation'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export default function StudentEntryPage() {
  const navigate = useNavigate()
  const [studentNumber, setStudentNumber] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionError, setSessionError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function checkSession() {
      try {
        const response = await fetch('/api/student/profile', {
          signal: controller.signal
        })

        if (controller.signal.aborted) return

        if (response.ok) {
          navigate('/student', { replace: true })
        } else if (response.status === 401) {
          setCheckingSession(false)
        } else {
          setSessionError(true)
        }
      } catch {
        if (!controller.signal.aborted) {
          setSessionError(true)
        }
      }
    }

    void checkSession()

    return () => controller.abort()
  }, [navigate])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const validation = validateIdentity(studentNumber, fullName)

    if (!validation.ok) {
      setError(validation.error)
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/student/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data)
      })

      const data = await response.json()

      if (data.code === 'STUDENT_SESSION_ACTIVE') {
        navigate('/student', { replace: true })
        return
      }

      if (!response.ok) {
        setError(data.error ?? 'Unable to continue.')
        return
      }

      navigate('/student')
    } catch {
      setError('Unable to connect. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (sessionError) {
    return <p role="alert">Unable to check your session. Please refresh.</p>
  }

  if (checkingSession) {
    return <p>Checking student session...</p>
  }

  return (
    <section className="auth-card" aria-labelledby="student-entry-title">
      <p className="eyebrow">Student access</p>
      <h1 id="student-entry-title">Student Identification</h1>
      <p className="muted">
        Enter your student number and full name to submit or view your consultation requests.
      </p>

      <form onSubmit={submit}>
        <label>
          Student Number
          <input
            value={studentNumber}
            onChange={event => setStudentNumber(event.target.value)}
            inputMode="numeric"
            required
          />
        </label>

        <label>
          Full Name
          <input
            value={fullName}
            onChange={event => setFullName(event.target.value)}
            maxLength={150}
            required
          />
        </label>

        {error && <p role="alert">{error}</p>}

        <button type="submit" disabled={loading}>
          {loading ? 'Please wait...' : 'Continue'}
        </button>
      </form>

      <p className="location-note">
        Consultation location: Computer Science Department, F1505.
      </p>
      <p className="auth-footer">
        <Link to="/admin/login">Professor Login</Link>
      </p>
    </section>
  )
}



