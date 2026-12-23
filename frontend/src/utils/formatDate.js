// ClauseFlow — Single canonical date formatter across all workspace pages, PDFs, and logs
// Always formats dates as: 23 Dec 2026

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

export function formatDate(input) {
  if (!input) return '—'
  const date =
    typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)
      ? new Date(`${input}T00:00:00`)
      : new Date(input)
  if (Number.isNaN(date.getTime())) return String(input)
  const day = date.getDate()
  const month = MONTHS_SHORT[date.getMonth()]
  const year = date.getFullYear()
  return `${day} ${month} ${year}`
}

export function formatDateTime(input) {
  if (!input) return '—'
  const date = new Date(input)
  if (Number.isNaN(date.getTime())) return String(input)
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
  return `${formatDate(date)}, ${time}`
}
