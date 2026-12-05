// STAGE68_UI
import { startVisiblePolling } from '../lib/polling'
import { validateConsultation, YEAR_LEVELS, CONSULTATION_PURPOSES } from '../../shared/validation'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

type Student = {
  id: string
  studentNumber: string
  fullName: string
}

type Consultation = {
  id: number
  degreeProgram: string
  yearLevel: string | null
  purpose: string
  concerns: string[]
  status: 'Pending' | 'Approved' | 'Rejected' | 'Completed'
  createdAt: string
  updatedAt: string
  version: number
}

const emptyForm = {
  degreeProgram: '',
  yearLevel: '',
  purpose: '',
  concerns: [''] as string[]
}

class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/student/${path}`, options)
  const data = await response.json()

  if (!response.ok) {
    throw new ApiError(
      data.error ?? 'Request failed.',
      response.status
    )
  }

  return data as T
}

export default function StudentDashboardPage() {
  const navigate = useNavigate()
  const [student, setStudent] = useState<Student | null>(null)
  const [requests, setRequests] = useState<Consultation[]>([])
  const [form, setForm] = useState(emptyForm)
  const [tab, setTab] = useState<'form' | 'history'>('form')
  const [editing, setEditing] = useState<Consultation | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [syncError, setSyncError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const [profile, history] = await Promise.all([
          api<{ student: Student }>('profile', {
            signal: controller.signal
          }),
          api<{ requests: Consultation[] }>('requests', {
            signal: controller.signal
          })
        ])

        if (!controller.signal.aborted) {
          setStudent(profile.student)
          setRequests(history.requests)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof ApiError && err.status === 401) {
          navigate('/', { replace: true })
        } else {
          setError('Unable to load student dashboard.')
        }
      }
    }

    void load()
    return () => controller.abort()
  }, [navigate])

  useEffect(() => {
    if (!student || busy) return

    return startVisiblePolling(async signal => {
      try {
        const data = await api<{ requests: Consultation[] }>(
          'requests', { signal }
        )

        if (!signal.aborted) {
          setRequests(data.requests)
          setSyncError('')
        }
      } catch (err) {
        if (signal.aborted) return

        if (err instanceof ApiError && err.status === 401) {
          navigate('/', { replace: true })
        } else {
          setSyncError('Unable to synchronize. Retrying automatically.')
        }
      }
    }, false)
  }, [student, busy, navigate])

  async function handleError(err: unknown) {
    if (err instanceof ApiError && err.status === 409) {
      setError(
        'This request has changed. Your unsaved input is preserved. Copy it before reopening the latest request.'
      )

      try {
        await refreshRequests()
      } catch (refreshError) {
        if (refreshError instanceof ApiError &&
            refreshError.status === 401) {
          navigate('/', { replace: true })
        }
      }

      return
    }

    if (err instanceof ApiError && err.status === 401) {
      navigate('/', { replace: true })
    } else {
      setError(err instanceof Error ? err.message : 'Request failed.')
    }
  }

  async function refreshRequests() {
    const data = await api<{ requests: Consultation[] }>('requests')
    setRequests(data.requests)
  }

  async function refresh() {
    setBusy(true)
    setError('')

    try {
      await refreshRequests()
    } catch (err) {
      await handleError(err)
    } finally {
      setBusy(false)
    }
  }

  function resetForm() {
    setForm(emptyForm)
    setEditing(null)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const validation = validateConsultation({
      ...form,
      concerns: form.concerns
    })

    if (!validation.ok) {
      setMessage('')
      setError(validation.error)
      return
    }

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await api(
        editing ? `requests/${editing.id}` : 'requests',
        {
          method: editing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...validation.data,
            version: editing?.version
          })
        }
      )

      setMessage(editing ? 'Request updated.' : 'Request submitted.')
      resetForm()
      setTab('history')
      await refreshRequests()
    } catch (err) {
      await handleError(err)
    } finally {
      setBusy(false)
    }
  }

  function edit(item: Consultation) {
    setEditing(item)
    setTab('form')
    setForm({
      degreeProgram: item.degreeProgram,
      yearLevel: item.yearLevel ?? '',
      purpose: item.purpose,
      concerns: item.concerns.length ? [...item.concerns] : ['']
    })
    setError('')
    setMessage('')
  }

  async function remove(item: Consultation) {
    if (busy) {
      return
    }

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await api(`requests/${item.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: item.version })
      })

      if (editing?.id === item.id) resetForm()

      setMessage('Request removed and retained for 30 days.')
      await refreshRequests()
    } catch (err) {
      await handleError(err)
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try {
      await api('logout', { method: 'POST' })
      navigate('/', { replace: true })
    } catch (err) {
      await handleError(err)
    }
  }

  if (!student) {
    return <p>{error || 'Loading student profile...'}</p>
  }

  return (
    <section className="student-dashboard">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Student portal</p>
          <h1>Student Dashboard</h1>
          <p className="muted">Welcome, {student.fullName}</p>
        </div>

        <button className="secondary"
          onClick={logout} disabled={busy}>
          Log Out
        </button>
      </div>

      <div className="mobile-tabs" role="group"
        aria-label="Student dashboard sections">
        <button type="button"
          aria-pressed={tab === 'form'}
          onClick={() => setTab('form')}>
          New Request
        </button>
        <button type="button"
          aria-pressed={tab === 'history'}
          onClick={() => setTab('history')}>
          History ({requests.length})
        </button>
      </div>

      <div className="student-layout">
      <div className={'panel student-form-panel' +
        (tab === 'form' ? ' mobile-active' : '')}>

      <h2>{editing ? 'Edit Request' : 'New Consultation Request'}</h2>

      <form onSubmit={submit}>
        <label>
          Student Number
          <input value={student.studentNumber} readOnly />
        </label>

        <label>
          Full Name
          <input value={student.fullName} readOnly />
        </label>

        <label>
          Degree Program
          <input
            value={form.degreeProgram}
            onChange={event => setForm({
              ...form, degreeProgram: event.target.value
            })}
            maxLength={150}
            required
          />
        </label>

        <label>
          Year Level (Optional)
          <select
            value={form.yearLevel}
            onChange={event => setForm({
              ...form, yearLevel: event.target.value
            })}
          >
            <option value="">Select year level (optional)</option>
            {YEAR_LEVELS.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </label>

        <label>
          Purpose
          <select
            value={form.purpose}
            onChange={event => setForm({
              ...form, purpose: event.target.value
            })}
            required
          >
            <option value="">Select consultation purpose</option>
            {CONSULTATION_PURPOSES.map(purpose => (
              <option key={purpose} value={purpose}>{purpose.replace(/\b\w/g, c => c.toUpperCase())}</option>
            ))}
          </select>
        </label>

        <fieldset className="concerns-fieldset">
          <legend>Concern Details (Optional)</legend>

          {form.concerns.map((concern, index) => (
            <div className="concern-field" key={index}>
              <label>
                Concern {index + 1}
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={concern}
                  disabled={busy}
                  placeholder="Describe your concern"
                  onChange={event => setForm(current => ({
                    ...current,
                    concerns: current.concerns.map(
                      (value, i) => i === index
                        ? event.target.value : value
                    )
                  }))}
                />
              </label>

              {form.concerns.length > 1 && (
                <button type="button"
                  className="secondary compact"
                  disabled={busy}
                  onClick={() => setForm(current => ({
                    ...current,
                    concerns: current.concerns.filter(
                      (_, i) => i !== index
                    )
                  }))}>
                  Remove Concern
                </button>
              )}
            </div>
          ))}

          <button type="button" className="secondary"
            disabled={busy || form.concerns.length >= 20}
            onClick={() => setForm(current => ({
              ...current,
              concerns: [...current.concerns, '']
            }))}>
            + Add Another Concern
          </button>
        </fieldset>

        <button type="submit" disabled={busy}>
          {editing ? 'Save Changes' : 'Submit Request'}
        </button>

        {editing && (
          <button className="secondary" type="button" onClick={resetForm} disabled={busy}>
            Cancel Editing
          </button>
        )}
      </form>
      </div>

      <div className="dashboard-notices">
      {error && <p role="alert">{error}</p>}
      {syncError && <p role="alert">{syncError}</p>}
      {message && <p role="status">{message}</p>}

      </div>

      <div className={'panel student-history-panel' +
        (tab === 'history' ? ' mobile-active' : '')}>

      <div className="section-heading">
        <h2>Consultation History</h2>
        <button className="secondary compact"
          onClick={refresh} disabled={busy}>
          Refresh
        </button>
      </div>

      {requests.length === 0 && <p>No consultation requests yet.</p>}

      {requests.map(item => (
        <article className="request-card" key={item.id}>
          <h3>{item.purpose.replace(/\b\w/g, c => c.toUpperCase())}</h3>
          <p className={'status-pill status-' + item.status.toLowerCase()}>
            {item.status}
          </p>
          <p><strong>Degree Program:</strong> {item.degreeProgram}</p>

          {item.yearLevel && (
            <p><strong>Year Level:</strong> {item.yearLevel}</p>
          )}

          {item.concerns.length > 0 && (
            <ul>
              {item.concerns.map((concern, index) => (
                <li key={index}>{concern}</li>
              ))}
            </ul>
          )}

          <p>
            Submitted: {new Date(item.createdAt).toLocaleString(
              'en-PH', { timeZone: 'Asia/Manila' }
            )}
          </p>

          {item.status === 'Approved' && (
            <p className="approval-note">
              You may proceed to F1505 for your consultation.
            </p>
          )}

          {item.status === 'Pending' && (
            <button className="secondary" onClick={() => edit(item)} disabled={busy}>
              Edit
            </button>
          )}

          {item.status !== 'Completed' && (
            <button className="danger" onClick={() => remove(item)} disabled={busy}>
              Remove
            </button>
          )}
        </article>
      ))}
      </div>
      </div>
    </section>
  )
}




