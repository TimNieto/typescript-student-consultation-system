import { YEAR_LEVELS, CONSULTATION_PURPOSES } from '../../shared/validation'
// STAGE68_UI
import { startVisiblePolling } from '../lib/polling'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

type Administrator = {
  id: number
  email: string
}

type Status = 'Pending' | 'Approved' | 'Rejected' | 'Completed'

type Consultation = {
  id: number
  studentNumber: string
  fullName: string
  degreeProgram: string
  yearLevel: string | null
  purpose: string
  concerns: string[]
  status: Status
  createdAt: string
  updatedAt: string
  version: number
  deletedAt: number | null
  deletedBy: 'Student' | 'Professor' | null
}

const STATUSES = [
  'All', 'Pending', 'Approved', 'Rejected', 'Completed'
]

class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/admin/${path}`, options)
  const data = await response.json()

  if (!response.ok) {
    throw new ApiError(
      data.error ?? 'Request failed.',
      response.status
    )
  }

  return data as T
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-PH', {
    timeZone: 'Asia/Manila'
  })
}

export default function AdminDashboardPage() {
  const navigate = useNavigate()

  const [administrator, setAdministrator] =
    useState<Administrator | null>(null)

  const [requests, setRequests] = useState<Consultation[]>([])
  const [currentTime, setCurrentTime] = useState(0)
  const [filter, setFilter] = useState('All')
  const [showTrash, setShowTrash] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [programs, setPrograms] = useState<string[]>([])
  const [optionsError, setOptionsError] = useState('')

  const [filters, setFilters] = useState({
    degree: '',
    year: '',
    purpose: '',
    from: '',
    to: ''
  })
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [selectedDetails, setSelectedDetails] =
    useState<Consultation | null>(null)

  const [syncError, setSyncError] = useState('')

  const selected = requests.find(item => item.id === selectedId)
    ?? (selectedDetails?.id === selectedId ? selectedDetails : null)

  useEffect(() => {
    if (busy) return

    let profileLoaded = false

    return startVisiblePolling(async signal => {
      try {
        if (!profileLoaded) {
          const profile = await api<{
            administrator: Administrator
          }>('me', { signal })

          if (signal.aborted) return

          setAdministrator(profile.administrator)
          profileLoaded = true
        }

        const history = await api<{
          requests: Consultation[]
          hasNext: boolean
        }>(
          'requests?' + new URLSearchParams({
            trash: showTrash ? '1' : '0',
            status: filter,
            page: String(page),
            q: search,
            ...filters
          }).toString(),
          { signal }
        )

        if (signal.aborted) return

        setCurrentTime(Date.now() / 1000)
        setRequests(history.requests)
        setHasNext(history.hasNext)
        setSyncError('')

        if (selectedId !== null) {
          const current = history.requests.find(
            item => item.id === selectedId
          )

          if (current) {
            setSelectedDetails(current)
          } else {
            try {
              const detail = await api<{ request: Consultation }>(
                `requests/${selectedId}?trash=${showTrash ? 1 : 0}`, { signal }
              )

              if (!signal.aborted) {
                setSelectedDetails(detail.request)
              }
            } catch (err) {
              if (signal.aborted) return

              if (err instanceof ApiError && err.status === 404) {
                setSelectedId(null)
                setSelectedDetails(null)
              } else {
                throw err
              }
            }
          }
        }

        if (!signal.aborted &&
            history.requests.length === 0 && page > 1) {
          setPage(page - 1)
        }
      } catch (err) {
        if (signal.aborted) return

        if (err instanceof ApiError && err.status === 401) {
          navigate('/admin/login', { replace: true })
        } else {
          if (err instanceof ApiError && err.status === 400) {
            setRequests([])
            setHasNext(false)
            setSyncError(err.message)
          } else {
            setSyncError('Unable to synchronize. Retrying automatically.')
          }
        }
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }, true, search ? 60000 : 15000)
  }, [navigate, filter, page, revision, busy, selectedId, search, filters, showTrash])

  useEffect(() => {
    const next = searchInput.trim()
    if (next === search) return

    const timer = window.setTimeout(() => {
      setLoading(true)
      setPage(1)
      setSearch(next)
      setSelectedId(null)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [searchInput, search])

  const hasAdministrator = administrator !== null

  useEffect(() => {
    if (!hasAdministrator) return

    return startVisiblePolling(async signal => {
      try {
        const data = await api<{ programs: string[] }>(
          `requests/options?trash=${showTrash ? 1 : 0}`, { signal }
        )

        if (!signal.aborted) {
          setPrograms(data.programs)
          setOptionsError('')
        }
      } catch (err) {
        if (signal.aborted) return

        if (err instanceof ApiError && err.status === 401) {
          navigate('/admin/login', { replace: true })
        } else {
          setOptionsError('Unable to load degree program options.')
        }
      }
    }, true, 60000)
  }, [hasAdministrator, navigate, revision, showTrash])

  function updateFilter(key: keyof typeof filters, value: string) {
    setLoading(true)
    setPage(1)
    setSelectedId(null)
    setFilters(current => ({ ...current, [key]: value }))
  }

  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setFilter('All')
    setFilters({
      degree: '', year: '', purpose: '', from: '', to: ''
    })
    setPage(1)
    setSelectedId(null)
    setError('')
    setMessage('')
    setLoading(true)
  }

  function refresh() {
    setLoading(true)
    setRevision(value => value + 1)
  }

  function handleError(err: unknown) {
    if (err instanceof ApiError && err.status === 401) {
      navigate('/admin/login', { replace: true })
    } else {
      setError(err instanceof Error ? err.message : 'Request failed.')

      if (err instanceof ApiError && err.status === 409) {
        refresh()
      }
    }
  }


  async function updateStatus(item: Consultation, status: Status) {
    if (busy || loading) return

    setBusy(true)
    setError('')
    setMessage('')

    try {
      await api(`requests/${item.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          version: item.version
        })
      })

      const updated = {
        ...item,
        status,
        version: item.version + 1
      }

      setRequests(current => current
        .map(row => row.id === item.id ? updated : row)
        .filter(row => filter === 'All' || row.status === filter)
      )

      if (selectedId === item.id) {
        setSelectedDetails(updated)
      }

    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }


  function remainingDays(item: Consultation) {
    if (item.deletedAt === null) return 0

    return Math.max(0, Math.ceil(
      (item.deletedAt + 30 * 86400 - currentTime) / 86400
    ))
  }

  async function moveRequest(item: Consultation, restore: boolean) {
    if (busy || loading) return



    setBusy(true)
    setError('')
    setMessage('')

    try {
      await api(`requests/${item.id}/${restore ? 'restore' : 'trash'}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: item.version,
          confirmStudentRemoval:
            restore && item.deletedBy === 'Student'
        })
      })

      setRequests(current => current.filter(
        row => row.id !== item.id
      ))

      setSelectedId(null)
      setSelectedDetails(null)
      setMessage(restore
        ? 'Request restored.'
        : 'Request moved to Recycle Bin.')

      refresh()
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  function statusActions(item: Consultation) {
    if (showTrash) {
      return (
        <button type="button"
          className="secondary"
          disabled={busy || loading}
          onClick={() => moveRequest(item, true)}>
          Restore
        </button>
      )
    }

    const completed = item.status === 'Completed'
    const approved = item.status === 'Approved' || completed
    const rejected = item.status === 'Rejected'

    return (
      <div className="status-actions">
        <button
          type="button"
          className={approved ? 'selected-approve' : 'secondary'}
          aria-pressed={approved}
          disabled={busy || loading || completed}
          onClick={() => updateStatus(
            item, approved ? 'Pending' : 'Approved'
          )}
        >
          Approve
        </button>

        <button
          type="button"
          className={rejected ? 'selected-reject' : 'danger'}
          aria-pressed={rejected}
          disabled={busy || loading || completed}
          onClick={() => updateStatus(
            item, rejected ? 'Pending' : 'Rejected'
          )}
        >
          Reject
        </button>

        <button
          type="button"
          className={completed ? 'selected-complete'
            : approved ? 'secondary' : 'complete-inactive'}
          aria-pressed={completed}
          disabled={busy || loading || !approved}
          onClick={() => updateStatus(
            item, completed ? 'Approved' : 'Completed'
          )}
        >
          Complete
        </button>

        <button type="button"
          className="danger"
          disabled={busy || loading}
          onClick={() => moveRequest(item, false)}>
          Trash
        </button>
      </div>
    )
  }

  async function logout() {
    setBusy(true)

    try {
      await api('logout', { method: 'POST' })
      navigate('/admin/login', { replace: true })
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
    }
  }

  if (!administrator) {
    return <p>{error || syncError || 'Loading professor dashboard...'}</p>
  }

  return (
    <section className="admin-dashboard">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Professor portal</p>
          <h1>Consultation Management</h1>
          <p className="muted">{administrator.email}</p>
        </div>

        <button className="secondary"
          onClick={logout} disabled={busy}>
          Log Out
        </button>
      </div>

      <div className="panel admin-panel">
      <div className="section-heading">
        <h2>{showTrash ? 'Recycle Bin' : 'Consultation Requests'}</h2>

        <button type="button"
          className="secondary"
          disabled={busy}
          onClick={() => {
            setRequests([])
            setSelectedDetails(null)
            clearFilters()
            setShowTrash(!showTrash)
          }}>
          {showTrash ? 'Back to Requests' : 'Recycle Bin'}
        </button>
      </div>

      {showTrash && (
        <p className="muted">
          Each request is permanently deleted 30 days after removal.
        </p>
      )}
      <label className="global-search">
        Search Consultations
        <input
          type="search"
          maxLength={200}
          value={searchInput}
          placeholder="Search all consultation information..."
          onChange={event => setSearchInput(event.target.value)}
        />
      </label>

      {optionsError && <p role="alert">{optionsError}</p>}

      <div className="table-toolbar filter-grid">
        <label>
          Degree Program
          <select value={filters.degree}
            onChange={event => updateFilter('degree', event.target.value)}>
            <option value="">All programs</option>
            {Array.from(new Set([
              ...programs,
              ...(filters.degree ? [filters.degree] : [])
            ])).map(program => (
              <option key={program} value={program}>{program}</option>
            ))}
          </select>
        </label>

        <label>
          Year Level
          <select value={filters.year}
            onChange={event => updateFilter('year', event.target.value)}>
            <option value="">All year levels</option>
            {YEAR_LEVELS.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
            <option value="__none__">Not specified</option>
          </select>
        </label>

        <label>
          Purpose
          <select value={filters.purpose}
            onChange={event => updateFilter('purpose', event.target.value)}>
            <option value="">All Purposes</option>
            {CONSULTATION_PURPOSES.map(purpose => (
              <option key={purpose} value={purpose}>{purpose.replace(/\b\w/g, c => c.toUpperCase())}</option>
            ))}
          </select>
        </label>

        <label>
          Date From
          <input type="date" value={filters.from}
            max={filters.to || undefined}
            onChange={event => updateFilter('from', event.target.value)}
          />
        </label>

        <label>
          Date To
          <input type="date" value={filters.to}
            min={filters.from || undefined}
            onChange={event => updateFilter('to', event.target.value)}
          />
        </label>

      <label>
        Filter by Status
        <select
          value={filter}
          disabled={busy || loading}
          onChange={event => {
            setLoading(true)
            setFilter(event.target.value)
            setPage(1)
            setSelectedId(null)
            setError('')
            setMessage('')
          }}
        >
          {STATUSES.map(status => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </label>

      <div className="filter-actions">
      <button type="button" className="secondary"
        onClick={clearFilters} disabled={busy}>
        Clear Filters
      </button>

      <button className="secondary"
        onClick={() => {
          setError('')
          refresh()
        }}
        disabled={busy || loading}
      >
        Refresh
      </button>
      </div>
      </div>

      {error && <p role="alert">{error}</p>}
      {syncError && <p role="alert">{syncError}</p>}
      {message && <p role="status">{message}</p>}


      {!showTrash && !loading && requests.length === 0 && (
        <p>No consultation requests found.</p>
      )}

      <div className="table-container" aria-busy={loading}>
        <table className="requests-table">
          <thead>
            <tr>
              <th>Consultation ID</th>
              <th>Student Number</th>
              <th>Full Name</th>
              <th>Degree Program</th>
              <th>Year Level</th>
              <th>Purpose</th>
              <th>Concerns</th>
              <th>Date and Time Submitted</th>
              <th>Status</th>
              {showTrash && <th>Removed By</th>}
              {showTrash && <th>Retention Remaining</th>}
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {requests.map(item => (
              <tr key={item.id}>
                <td className="consultation-id">{item.id}</td>
                <td>{item.studentNumber}</td>
                <td>{item.fullName}</td>
                <td>{item.degreeProgram}</td>
                <td>{item.yearLevel ?? 'Not specified'}</td>
                <td>{item.purpose.replace(/\b\w/g, c => c.toUpperCase())}</td>
                <td className="concern-preview">
                  {item.concerns.length === 0
                    ? 'None'
                    : item.concerns.join('; ').length > 100
                      ? item.concerns.join('; ').slice(0, 100) + '...'
                      : item.concerns.join('; ')}
                </td>
                <td>{formatDate(item.createdAt)}</td>
                <td>
                  <span className={'status-pill status-' +
                    item.status.toLowerCase()}>
                    {item.status}
                  </span>
                </td>
                {showTrash && (
                  <td>{item.deletedBy}</td>
                )}
                {showTrash && (
                  <td>
                    {remainingDays(item)} day(s)
                    {item.deletedAt !== null && (
                      <p className="muted">
                        Expires: {formatDate(new Date(
                          (item.deletedAt + 30 * 86400) * 1000
                        ).toISOString())}
                      </p>
                    )}
                  </td>
                )}
                <td>
                  <button
                    onClick={() => setSelectedId(item.id)}
                    disabled={busy || loading}
                  >
                    View
                  </button>

                  {statusActions(item)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pagination">
      <p>Page {page}</p>

      <button
        data-available={page > 1}
        disabled={page === 1 || busy || loading}
        onClick={() => {
          setLoading(true)
          setPage(value => value - 1)
        }}
      >
        Previous
      </button>

      <button
        data-available={hasNext}
        disabled={!hasNext || busy || loading}
        onClick={() => {
          setLoading(true)
          setPage(value => value + 1)
        }}
      >
        Next
      </button>
      </div>
      </div>

      {selected && (
        <article className="panel request-details">
          <h2>Request Details</h2>
          <p><strong>Consultation ID:</strong> {selected.id}</p>

          <p><strong>Full Name:</strong> {selected.fullName}</p>
          <p><strong>Student Number:</strong> {selected.studentNumber}</p>
          <p><strong>Degree Program:</strong> {selected.degreeProgram}</p>
          <p><strong>Year Level:</strong> {selected.yearLevel ?? 'Not specified'}</p>
          <p><strong>Purpose:</strong> {selected.purpose.replace(/\b\w/g, c => c.toUpperCase())}</p>
          <p>
            <strong>Status:</strong>{' '}
            <span className={'status-pill status-' +
              selected.status.toLowerCase()}>
              {selected.status}
            </span>
          </p>
          <p><strong>Submitted:</strong> {formatDate(selected.createdAt)}</p>

          {showTrash && (
            <>
              <p><strong>Removed by:</strong> {selected.deletedBy}</p>
              <p><strong>Remaining retention:</strong> {remainingDays(selected)} day(s)</p>
            </>
          )}

          <h3>Concern Details</h3>

          {selected.concerns.length === 0
            ? <p>No concerns provided.</p>
            : (
              <ul>
                {selected.concerns.map((concern, index) => (
                  <li key={index}>{concern}</li>
                ))}
              </ul>
            )}

          {statusActions(selected)}

          <button className="secondary" onClick={() => setSelectedId(null)}>
            Close
          </button>
        </article>
      )}
    </section>
  )
}
