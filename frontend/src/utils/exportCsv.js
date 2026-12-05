const HEADERS = [
  'Reference ID',
  'Title',
  'Description',
  'Category',
  'Status',
  'Reported By',
  'Date Reported',
]

function escapeCell(value) {
  let text = String(value ?? '')
  // Stop spreadsheet apps from running user-entered text as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

function formatDay(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function reporter(issue) {
  const { studentName: name, studentEmail: email } = issue
  if (name && email) return `${name} (${email})`
  return name || email || 'Not provided'
}

export function exportIssuesCsv(issues, statusLabels) {
  const rows = issues.map((issue) => [
    issue.referenceId || 'Not assigned',
    issue.title,
    issue.description,
    issue.category,
    statusLabels[issue.status],
    reporter(issue),
    formatDay(issue.createdAt),
  ])
  const csv = [HEADERS, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n')

  // The byte order mark makes Excel read non-English characters correctly.
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `campusfix-issues-${formatDay(Date.now())}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}