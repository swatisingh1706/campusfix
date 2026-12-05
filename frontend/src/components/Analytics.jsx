// Every number here is calculated from the issues returned by GET /api/issues.

const SEGMENTS = [
  { key: 'pending', label: 'Pending' },
  { key: 'progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' },
]

function summarize(issues) {
  const total = issues.length
  return SEGMENTS.map((segment) => {
    const count = issues.filter((issue) => issue.status === segment.key).length
    return { ...segment, count, share: total ? (count / total) * 100 : 0 }
  })
}

export function StatusOverview({ issues }) {
  const segments = summarize(issues)
  const resolved = segments[2]

  return (
    <section className="panel">
      <div className="panel-header">
        <h2>Status overview</h2>
        <span className="panel-note">
          {resolved.count} of {issues.length} resolved
        </span>
      </div>
      <div className="panel-body">
        <div className="stacked-bar" aria-hidden="true">
          {segments.map((s) => (
            <span key={s.key} className={`fill-${s.key}`} style={{ width: `${s.share}%` }} />
          ))}
        </div>
        <ul className="legend legend-row">
          {segments.map((s) => (
            <li key={s.key}>
              <i className={`fill-${s.key}`} />
              <span>{s.label}</span>
              <strong>{s.count}</strong>
              <small>{Math.round(s.share)}%</small>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function Analytics({ issues, categories }) {
  if (issues.length === 0) return null

  const segments = summarize(issues)
  // Include any category stored in the database that is not in the standard list.
  const names = [...new Set([...categories, ...issues.map((issue) => issue.category)])]
  const rows = names
    .map((name) => ({ name, count: issues.filter((issue) => issue.category === name).length }))
    .sort((a, b) => b.count - a.count)
  const max = Math.max(...rows.map((row) => row.count), 1)

  // Cumulative start and end positions for each slice of the donut.
  const [pending, progress] = segments
  const first = pending.share
  const second = first + progress.share
  const gradient = `conic-gradient(var(--pending) 0% ${first}%, var(--progress) ${first}% ${second}%, var(--resolved) ${second}% 100%)`

  return (
    <section className="analytics" aria-label="Analytics">
      <article className="panel">
        <div className="panel-header">
          <h2>Issues by category</h2>
          <span className="panel-note">{issues.length} total</span>
        </div>
        <ul className="bars">
          {rows.map((row) => (
            <li key={row.name}>
              <span>{row.name}</span>
              <div className="bar-track" aria-hidden="true">
                <span style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
              <strong>{row.count}</strong>
            </li>
          ))}
        </ul>
      </article>

      <article className="panel">
        <div className="panel-header">
          <h2>Status breakdown</h2>
        </div>
        <div className="donut-wrap">
          <div
            className="donut"
            style={{ background: gradient }}
            aria-hidden="true"
          >
            <div>
              <strong>{Math.round(segments[2].share)}%</strong>
              <small>resolved</small>
            </div>
          </div>
          <ul className="legend">
            {segments.map((s) => (
              <li key={s.key}>
                <i className={`fill-${s.key}`} />
                <span>{s.label}</span>
                <strong>{s.count}</strong>
                <small>{Math.round(s.share)}%</small>
              </li>
            ))}
          </ul>
        </div>
      </article>
    </section>
  )
}