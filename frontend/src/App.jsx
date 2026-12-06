import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import './App.css'
import Analytics, { StatusOverview } from './components/Analytics.jsx'
import ThemeToggle from './components/ThemeToggle.jsx'
import Toasts from './components/Toasts.jsx'
import { exportIssuesCsv } from './utils/exportCsv.js'


const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')

const STATUS_VALUES = {
  pending: 'Pending',
  progress: 'In Progress',
  resolved: 'Resolved',
}

const STATUS_LABELS = {
  pending: 'Pending',
  progress: 'In Progress',
  resolved: 'Resolved',
}

const CATEGORIES = ['Infrastructure', 'Electrical', 'Cleanliness', 'Network', 'Other']

const DEMO_ADMIN = {
  email: 'admin@campusfix.com',
  password: 'admin123campusfix',
}

function decodeToken(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return {}
  }
}

function isExpired(token) {
  const { exp } = decodeToken(token)
  return Boolean(exp) && exp * 1000 <= Date.now()
}

function clearSession() {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
}

function loadSession() {
  try {
    const token = localStorage.getItem('token')
    const user = JSON.parse(localStorage.getItem('user'))
    if (!token || !user || isExpired(token)) {
      clearSession()
      return null
    }
    return { token, user }
  } catch {
    clearSession()
    return null
  }
}

// Builds a session from the login/register response and the JWT payload.
function buildSession(data, email) {
  const token = data?.token || data?.accessToken || data?.data?.token
  if (!token) return null
  const payload = decodeToken(token)
  const claims = payload.user || payload
  const raw = data.user || data.data?.user || data.data || data
  const user = {
    id: raw.id || raw._id || claims.id || claims._id || claims.userId || claims.sub || '',
    name: raw.name || claims.name || email.split('@')[0],
    email: raw.email || claims.email || email,
    role: String(raw.role || claims.role || 'student').toLowerCase(),
  }
  return { token, user }
}

function loadTheme() {
  try {
    return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function apiRequest(path, { method = 'GET', body, token, signal } = {}) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      signal,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(
      `Cannot reach the server at ${API_BASE}. Check that the backend is running and CORS is enabled.`,
      0,
    )
  }

  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      data?.msg ||
      data?.errors?.[0]?.msg ||
      `Request failed (${response.status})`
    throw new ApiError(String(message), response.status)
  }
  return data
}

function isAuthFailure(error) {
  if (error.status === 401) return true
  return [400, 403].includes(error.status) && /token|jwt/i.test(error.message)
}

function statusKey(status) {
  const value = String(status || '').toLowerCase()
  if (value.includes('progress')) return 'progress'
  if (value.includes('resolve')) return 'resolved'
  return 'pending'
}

function normalizeIssue(issue) {
  const owner =
    [
      issue.createdBy,
      issue.user,
      issue.reportedBy,
      issue.student,
      issue.submittedBy,
      issue.owner,
      issue.userId,
      issue.studentId,
    ].find(Boolean) || null
  const ownerIsObject = owner !== null && typeof owner === 'object'
  return {
    id: issue._id || issue.id,
    referenceId: issue.referenceId || '',
    title: issue.title || 'Untitled issue',
    description: issue.description || '',
    category: issue.category || 'Other',
    status: statusKey(issue.status),
    createdAt: issue.createdAt || issue.submittedAt || issue.date || null,
    ownerId: ownerIsObject ? owner._id || owner.id || '' : owner || '',
    studentName: (ownerIsObject && owner.name) || issue.studentName || '',
    studentEmail: (ownerIsObject && owner.email) || issue.studentEmail || '',
  }
}

function extractIssues(data) {
  const list = [data, data?.issues, data?.data, data?.data?.issues].find(Array.isArray)
  if (!list) throw new ApiError('The server returned an unexpected issue list format.', 200)
  return list
    .map(normalizeIssue)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
}

function formatDate(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

/* ------------------------------------------------------------------ */
/* Shared UI                                                           */
/* ------------------------------------------------------------------ */

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">CF</span>
      <span>
        <strong>CampusFix</strong>
        <small>Issue Tracking</small>
      </span>
    </div>
  )
}

function Alert({ type = 'error', children, onClose, action }) {
  if (!children) return null
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      <span className="alert-actions">
        {action}
        {onClose && (
          <button type="button" className="icon-button" onClick={onClose} aria-label="Dismiss">
            ✕
          </button>
        )}
      </span>
    </div>
  )
}

function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABELS[status]}</span>
}

function ReferenceId({ value }) {
  return (
    <span className={`ref-id ${value ? '' : 'ref-missing'}`}>{value || 'No reference ID'}</span>
  )
}

function Loader() {
  return (
    <div className="skeleton-list" role="status" aria-label="Loading issues">
      {[1, 2, 3].map((row) => (
        <div key={row} className="skeleton-row">
          <span className="skeleton skeleton-tile" />
          <div>
            <span className="skeleton" />
            <span className="skeleton skeleton-short" />
          </div>
        </div>
      ))}
    </div>
  )
}

function EmptyState({ title, message, action }) {
  return (
    <div className="state-box">
      <span className="state-icon">▤</span>
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  )
}

function Stats({ issues, ready }) {
  const count = (key) => issues.filter((issue) => issue.status === key).length
  const cards = [
    { label: 'Total Issues', value: issues.length, tone: 'total', icon: '▦' },
    { label: 'Pending', value: count('pending'), tone: 'pending', icon: '◔' },
    { label: 'In Progress', value: count('progress'), tone: 'progress', icon: '↻' },
    { label: 'Resolved', value: count('resolved'), tone: 'resolved', icon: '✓' },
  ]
  return (
    <section className="stats">
      {cards.map((card) => (
        <article key={card.label} className={`stat stat-${card.tone}`}>
          <div>
            <p>{card.label}</p>
            <strong>{ready ? card.value : <span className="skeleton skeleton-number" />}</strong>
          </div>
          <span className="stat-icon" aria-hidden="true">
            {card.icon}
          </span>
        </article>
      ))}
    </section>
  )
}

function IssueCard({ issue }) {
  return (
    <article className="issue-card">
      <div className="issue-top">
        <span className="category">{issue.category}</span>
        <StatusBadge status={issue.status} />
      </div>
      <ReferenceId value={issue.referenceId} />
      <h3>{issue.title}</h3>
      <p className="description">{issue.description}</p>
      <footer>Submitted {formatDate(issue.createdAt)}</footer>
    </article>
  )
}

function Filters({ query, setQuery, filter, setFilter }) {
  return (
    <div className="filters">
      <input
        type="search"
        placeholder="Search issues…"
        aria-label="Search issues"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <select
        aria-label="Filter by status"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="all">All statuses</option>
        {Object.entries(STATUS_LABELS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </div>
  )
}

function useFilteredIssues(issues) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const needle = query.trim().toLowerCase()
  const visible = issues.filter((issue) => {
    const haystack = [
      issue.referenceId,
      issue.title,
      issue.description,
      issue.category,
      issue.studentName,
      issue.studentEmail,
    ]
      .join(' ')
      .toLowerCase()
    return (filter === 'all' || issue.status === filter) && haystack.includes(needle)
  })
  return { visible, query, setQuery, filter, setFilter }
}

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

function AuthPage({ onLogin, notice, themeToggle }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const isRegister = mode === 'register'

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const switchMode = () => {
    setMode(isRegister ? 'login' : 'register')
    setForm({ name: '', email: '', password: '' })
    setError('')
    setSuccess('')
  }

  // Only fills the form. The user still has to press "Sign in".
  const fillDemoAdmin = () => {
    setForm({ name: '', ...DEMO_ADMIN })
    setError('')
    setSuccess('Demo admin details filled in. Click Sign in to continue.')
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    const email = form.email.trim()
    const name = form.name.trim()
    if (isRegister && !name) {
      setError('Please enter your name.')
      return
    }
    setBusy(true)
    try {
      // No role is ever sent: the backend decides who is an admin.
      const body = isRegister
        ? { name, email, password: form.password }
        : { email, password: form.password }
      const data = await apiRequest(`/api/auth/${mode}`, { method: 'POST', body })
      const session = buildSession(data, email)
      if (session) {
        onLogin(session)
      } else if (isRegister) {
        setMode('login')
        setForm({ name: '', email, password: '' })
        setSuccess('Account created. Please sign in.')
      } else {
        setError('Login succeeded but the server did not return a token.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <section className="auth-hero">
        <Brand />
        <div>
          <h1>Report it. Track it. Get it fixed.</h1>
          <p>One place for students and administrators to manage campus issues.</p>
          <ul>
            <li>Report a problem in under a minute</li>
            <li>Follow its status from pending to resolved</li>
            <li>Give administrators a clear view of what needs attention</li>
          </ul>
        </div>
        <small>Campus Issue Reporting &amp; Tracking System</small>
      </section>

      <section className="auth-panel">
        <div className="auth-theme">{themeToggle}</div>
        <form className="auth-card" onSubmit={submit}>
          <h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2>
          <p className="muted">
            {isRegister ? 'Register to start reporting issues.' : 'Sign in to continue.'}
          </p>
          {!error && !success && <Alert type="info">{notice}</Alert>}
          <Alert>{error}</Alert>
          <Alert type="success">{success}</Alert>

          {isRegister && (
            <label>
              Name
              <input name="name" value={form.name} onChange={update} autoComplete="name" required />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={update}
              autoComplete="email"
              required
            />
          </label>
          <label>
            Password
            <span className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={update}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                minLength={isRegister ? 6 : undefined}
                required
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>

          <button className="button button-primary button-block" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>

          <p className="switch">
            {isRegister ? 'Already have an account?' : 'New to CampusFix?'}{' '}
            <button type="button" className="link" onClick={switchMode} disabled={busy}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </form>

        {!isRegister && (
          <aside className="demo-card" aria-labelledby="demo-title">
            <div className="demo-header">
              <h3 id="demo-title">Demo Admin Access</h3>
              <span className="demo-tag">For evaluation</span>
            </div>
            <dl>
              <dt>Email</dt>
              <dd>{DEMO_ADMIN.email}</dd>
              <dt>Password</dt>
              <dd>{DEMO_ADMIN.password}</dd>
            </dl>
            <button
              type="button"
              className="button button-demo button-block"
              onClick={fillDemoAdmin}
              disabled={busy}
            >
              Use Demo Admin
            </button>
            <p>To test the student dashboard, register a new account or sign in as a student.</p>
          </aside>
        )}
      </section>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Student views                                                       */
/* ------------------------------------------------------------------ */

function StudentDashboard({ user, issues, loading, ready, goTo }) {
  return (
    <>
      <section className="welcome">
        <div>
          <h2>Welcome, {user.name} 👋</h2>
          <p>Spotted something broken on campus? Let the team know.</p>
        </div>
        <button className="button button-light" onClick={() => goTo('report')}>
          ＋ Report New Issue
        </button>
      </section>

      <Stats issues={issues} ready={ready} />
      {ready && issues.length > 0 && <StatusOverview issues={issues} />}

      <section className="panel">
        <div className="panel-header">
          <h2>Recent issues</h2>
          {issues.length > 0 && (
            <button className="link" onClick={() => goTo('issues')}>
              View all →
            </button>
          )}
        </div>
        {loading && !ready ? (
          <Loader />
        ) : !ready ? (
          <EmptyState title="Issues unavailable" message="Use Refresh to try again." />
        ) : issues.length === 0 ? (
          <EmptyState
            title="No issues yet"
            message="Your reports will appear here."
            action={
              <button className="button button-primary" onClick={() => goTo('report')}>
                Report your first issue
              </button>
            }
          />
        ) : (
          <ul className="recent">
            {issues.slice(0, 5).map((issue) => (
              <li key={issue.id}>
                <span className="issue-tile" aria-hidden="true">
                  {issue.category.charAt(0)}
                </span>
                <div>
                  <strong>{issue.title}</strong>
                  <p className="clamp">{issue.description}</p>
                  <small>
                    <ReferenceId value={issue.referenceId} /> {issue.category} ·{' '}
                    {formatDate(issue.createdAt)}
                  </small>
                </div>
                <StatusBadge status={issue.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function ReportIssue({ request, onCreated, goTo, notify }) {
  const empty = { title: '', description: '', category: '' }
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setSuccess('')
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    const body = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
    }
    if (!body.title || !body.description) {
      setError('Title and description cannot be blank.')
      return
    }
    setBusy(true)
    try {
      const data = await request('/api/issues', { method: 'POST', body })
      const referenceId = (data?.issue || data?.data?.issue || data?.data || data)?.referenceId
      const suffix = referenceId ? ` Reference ID: ${referenceId}` : ''
      setForm(empty)
      setSuccess(`Your issue has been submitted.${suffix}`)
      notify('success', `Issue reported successfully.${suffix}`)
      onCreated()
    } catch (err) {
      setError(err.message)
      notify('error', `Issue not submitted: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel form-panel">
      <div className="panel-header">
        <h2>Issue details</h2>
      </div>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Alert
          type="success"
          action={
            <button type="button" className="link" onClick={() => goTo('issues')}>
              View my issues
            </button>
          }
        >
          {success}
        </Alert>
        <label>
          Issue title
          <input
            name="title"
            value={form.title}
            onChange={update}
            placeholder="e.g. Projector not working in Room 204"
            maxLength={120}
            required
          />
        </label>
        <label>
          Category
          <select name="category" value={form.category} onChange={update} required>
            <option value="" disabled>
              Select a category
            </option>
            {CATEGORIES.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          Description
          <textarea
            name="description"
            value={form.description}
            onChange={update}
            rows={6}
            maxLength={1000}
            placeholder="Describe the problem, where it is, and when you noticed it."
            required
          />
          <small className="counter">{form.description.length}/1000</small>
        </label>
        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={() => goTo('dashboard')}>
            Cancel
          </button>
          <button className="button button-primary" disabled={busy}>
            {busy ? 'Submitting…' : 'Submit issue'}
          </button>
        </div>
      </form>
    </section>
  )
}

function MyIssues({ issues, loading, ready, goTo }) {
  const { visible, ...filters } = useFilteredIssues(issues)

  if (loading && !ready) return <Loader />
  if (!ready) {
    return <EmptyState title="Issues unavailable" message="Use Refresh to try again." />
  }
  if (issues.length === 0) {
    return (
      <EmptyState
        title="No issues yet"
        message="You have not reported anything so far."
        action={
          <button className="button button-primary" onClick={() => goTo('report')}>
            Report New Issue
          </button>
        }
      />
    )
  }
  return (
    <>
      <Filters {...filters} />
      {visible.length === 0 ? (
        <EmptyState title="No matches" message="Try a different search or status." />
      ) : (
        <div className="issue-grid">
          {visible.map((issue) => (
            <IssueCard key={issue.id} issue={issue} />
          ))}
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Admin view                                                          */
/* ------------------------------------------------------------------ */

function ConfirmDialog({ issue, busy, onCancel, onConfirm }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <span className="modal-icon" aria-hidden="true">
          !
        </span>
        <h2 id="confirm-title">Delete this issue?</h2>
        <p>
          <strong>“{issue.title}”</strong> will be permanently removed. This cannot be undone.
        </p>
        <div className="form-actions">
          <button className="button button-ghost" onClick={onCancel} disabled={busy} autoFocus>
            Cancel
          </button>
          <button className="button button-danger" onClick={onConfirm} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete issue'}
          </button>
        </div>
      </div>
    </div>
  )
}

function AdminDashboard({ issues, setIssues, loading, ready, request, notify }) {
  const { visible, ...filters } = useFilteredIssues(issues)
  const [busyIds, setBusyIds] = useState([])
  const [target, setTarget] = useState(null)

  const setBusy = (id, busy) =>
    setBusyIds((ids) => (busy ? [...ids, id] : ids.filter((item) => item !== id)))

  // Exports every loaded issue, regardless of the search box and status filter.
  const exportCsv = () => {
    if (issues.length === 0) {
      notify('error', 'There are no issues to export yet.')
      return
    }
    try {
      exportIssuesCsv(issues, STATUS_LABELS)
      notify('success', `Exported ${issues.length} issue${issues.length === 1 ? '' : 's'} to CSV.`)
    } catch (err) {
      notify('error', `Export failed: ${err.message}`)
    }
  }

  const changeStatus = async (issue, status) => {
    setBusy(issue.id, true)
    try {
      await request(`/api/issues/${issue.id}/status`, {
        method: 'PATCH',
        body: { status: STATUS_VALUES[status] },
      })
      setIssues((list) => list.map((i) => (i.id === issue.id ? { ...i, status } : i)))
      notify('success', `“${issue.title}” marked as ${STATUS_LABELS[status]}.`)
    } catch (err) {
      notify('error', `Status not updated: ${err.message}`)
    } finally {
      setBusy(issue.id, false)
    }
  }

  const remove = async () => {
    const issue = target
    setBusy(issue.id, true)
    try {
      await request(`/api/issues/${issue.id}`, { method: 'DELETE' })
      setIssues((list) => list.filter((i) => i.id !== issue.id))
      notify('success', `“${issue.title}” was deleted.`)
    } catch (err) {
      notify('error', `Issue not deleted: ${err.message}`)
    } finally {
      setBusy(issue.id, false)
      setTarget(null)
    }
  }

  return (
    <>
      <Stats issues={issues} ready={ready} />
      {ready && <Analytics issues={issues} categories={CATEGORIES} />}

      <section className="panel">
        <div className="panel-header">
          <h2>All reported issues</h2>
          <div className="panel-tools">
            <Filters {...filters} />
            <button
              type="button"
              className="button button-primary"
              onClick={exportCsv}
              disabled={loading || !ready}
            >
              ↓ Export CSV
            </button>
          </div>
        </div>
        {loading && !ready ? (
          <Loader />
        ) : !ready ? (
          <EmptyState title="Issues unavailable" message="Use Refresh to try again." />
        ) : visible.length === 0 ? (
          <EmptyState
            title={issues.length ? 'No matches' : 'No issues reported'}
            message={
              issues.length ? 'Try a different search or status.' : 'New reports will appear here.'
            }
          />
        ) : (
          <table className="issue-table">
            <thead>
              <tr>
                <th>Issue</th>
                <th>Student</th>
                <th>Category</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((issue) => {
                const busy = busyIds.includes(issue.id)
                return (
                  <tr key={issue.id}>
                    <td data-label="Issue">
                      <ReferenceId value={issue.referenceId} />
                      <strong>{issue.title}</strong>
                      <p className="description">{issue.description}</p>
                    </td>
                    <td data-label="Student">
                      <strong>{issue.studentName || 'Name not provided'}</strong>
                      <small>{issue.studentEmail || 'Email not provided'}</small>
                    </td>
                    <td data-label="Category">
                      <span className="category">{issue.category}</span>
                    </td>
                    <td data-label="Submitted">{formatDate(issue.createdAt)}</td>
                    <td data-label="Status">
                      <select
                        className={`status-select badge-${issue.status}`}
                        aria-label={`Status of ${issue.title}`}
                        value={issue.status}
                        disabled={busy}
                        onChange={(e) => changeStatus(issue, e.target.value)}
                      >
                        {Object.entries(STATUS_LABELS).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-label="Actions">
                      <button
                        className="button button-outline-danger"
                        disabled={busy}
                        onClick={() => setTarget(issue)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>

      {target && (
        <ConfirmDialog
          issue={target}
          busy={busyIds.includes(target.id)}
          onCancel={() => setTarget(null)}
          onConfirm={remove}
        />
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Application shell                                                   */
/* ------------------------------------------------------------------ */

const STUDENT_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦' },
  { id: 'report', label: 'Report Issue', icon: '＋' },
  { id: 'issues', label: 'My Issues', icon: '☰' },
]

const ADMIN_NAV = [{ id: 'dashboard', label: 'Admin Dashboard', icon: '▦' }]

function Dashboard({ session, onLogout, onExpire, notify, themeToggle }) {
  const { token, user } = session
  const isAdmin = user.role === 'admin'
  const nav = isAdmin ? ADMIN_NAV : STUDENT_NAV

  const [view, setView] = useState('dashboard')
  const [menuOpen, setMenuOpen] = useState(false)
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  // Every authenticated call goes through here so expired tokens are handled once.
  const request = useCallback(
    async (path, options = {}) => {
      if (isExpired(token)) {
        onExpire()
        throw new ApiError('Your session has expired.', 401)
      }
      try {
        return await apiRequest(path, { ...options, token })
      } catch (err) {
        if (isAuthFailure(err)) onExpire()
        throw err
      }
    },
    [token, onExpire],
  )

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await request('/api/issues', { signal: controller.signal })
        setIssues(extractIssues(data))
        setReady(true)
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [request, reloadKey])

  // Students only see their own reports, even if the API returns everything.
  // The backend must still enforce this; hiding rows here is not security.
  const myIssues = useMemo(
    () =>
      issues.filter(
        (issue) => !issue.ownerId || !user.id || String(issue.ownerId) === String(user.id),
      ),
    [issues, user.id],
  )

  const goTo = (next) => {
    setView(next)
    setMenuOpen(false)
    window.scrollTo(0, 0)
  }

  const title = nav.find((item) => item.id === view)?.label
  const shared = { loading, ready, goTo }

  return (
    <div className="layout">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <Brand />
        <nav>
          {nav.map((item) => (
            <button
              key={item.id}
              className={view === item.id ? 'active' : ''}
              aria-current={view === item.id ? 'page' : undefined}
              onClick={() => goTo(item.id)}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="profile">
            <span className="avatar">{user.name.charAt(0).toUpperCase()}</span>
            <span>
              <strong>{user.name}</strong>
              <small>{isAdmin ? 'Administrator' : 'Student'}</small>
            </span>
          </div>
          <button className="logout" onClick={onLogout}>
            → Log out
          </button>
        </div>
      </aside>

      {menuOpen && (
        <button className="scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
      )}

      <div className="content">
        <header className="topbar">
          <button className="menu-button" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            ☰
          </button>
          <h1>{title}</h1>
          {themeToggle}
          <button className="button button-ghost" onClick={reload} disabled={loading}>
            {loading ? 'Refreshing…' : '↻ Refresh'}
          </button>
        </header>

        <main className="page" key={view}>
          <Alert
            action={
              <button className="link" onClick={reload}>
                Retry
              </button>
            }
          >
            {error}
          </Alert>

          {isAdmin ? (
            <AdminDashboard
              {...shared}
              issues={issues}
              setIssues={setIssues}
              request={request}
              notify={notify}
            />
          ) : view === 'report' ? (
            <ReportIssue request={request} onCreated={reload} goTo={goTo} notify={notify} />
          ) : view === 'issues' ? (
            <MyIssues {...shared} issues={myIssues} />
          ) : (
            <StudentDashboard {...shared} user={user} issues={myIssues} />
          )}
        </main>
      </div>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(loadSession)
  const [notice, setNotice] = useState('')
  const [theme, setTheme] = useState(loadTheme)
  const [toasts, setToasts] = useState([])

  const notify = useCallback((type, message) => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((list) => [...list.slice(-3), { id, type, message }])
  }, [])

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // Storage can be blocked; the theme still applies for this visit.
    }
  }, [theme])

  const toggleTheme = () => {
    const root = document.documentElement
    root.classList.add('theme-transition')
    window.setTimeout(() => root.classList.remove('theme-transition'), 350)
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  const login = useCallback((next) => {
    localStorage.setItem('token', next.token)
    localStorage.setItem('user', JSON.stringify(next.user))
    setNotice('')
    setSession(next)
    notify('success', `Signed in as ${next.user.name}.`)
  }, [notify])

  const logout = useCallback(() => {
    clearSession()
    setNotice('')
    setSession(null)
    notify('success', 'You have been signed out.')
  }, [notify])

  const expire = useCallback(() => {
    clearSession()
    setNotice('Your session has expired. Please sign in again.')
    setSession(null)
  }, [])

  // Sign out automatically when the JWT reaches its expiry time.
  useEffect(() => {
    if (!session) return undefined
    const { exp } = decodeToken(session.token)
    if (!exp) return undefined
    const delay = Math.min(Math.max(exp * 1000 - Date.now(), 0), 2147483647)
    const timer = setTimeout(() => {
      if (isExpired(session.token)) expire()
    }, delay)
    return () => clearTimeout(timer)
  }, [session, expire])

  const themeToggle = <ThemeToggle theme={theme} onToggle={toggleTheme} />

  return (
    <>
      {session ? (
        <Dashboard
          key={session.token}
          session={session}
          onLogout={logout}
          onExpire={expire}
          notify={notify}
          themeToggle={themeToggle}
        />
      ) : (
        <AuthPage onLogin={login} notice={notice} themeToggle={themeToggle} />
      )}
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </>
  )
}
