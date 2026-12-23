// ClauseFlow — Renewal reminder persistence service (localStorage demo store)
// Async functions allow swapping in backend endpoints cleanly later.

const REMINDERS_KEY = 'clauseflow_renewal_reminders'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function readReminders() {
  try {
    const raw = localStorage.getItem(REMINDERS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeReminders(ids) {
  try {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(ids))
  } catch {
    // Ignore storage errors
  }
}

export async function getReminderContractIds() {
  await delay(40)
  return readReminders()
}

export async function setContractReminder(contractId, enabled = true) {
  await delay(60)
  const current = new Set(readReminders())
  if (enabled) current.add(contractId)
  else current.delete(contractId)
  const next = Array.from(current)
  writeReminders(next)
  return next
}
