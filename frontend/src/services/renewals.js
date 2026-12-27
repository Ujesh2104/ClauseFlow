// ClauseFlow — Renewal reminder persistence service (Backend PostgreSQL in Real Mode + localStorage in Demo Mode)

import { isDemoSession } from './auth'

const API_BASE_URL = 'http://localhost:8080'
const REMINDERS_KEY = 'clauseflow_renewal_reminders'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function readReminders() {
  try {
    const raw = localStorage.getItem(REMINDERS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

function writeReminders(ids) {
  try {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify(ids.map(String)))
  } catch {
    // Ignore storage errors
  }
}

export async function getReminderContractIds() {
  if (isDemoSession()) {
    await delay(40)
    return readReminders()
  }

  const response = await fetch(`${API_BASE_URL}/api/renewals/reminders`, {
    method: 'GET',
    credentials: 'include',
  })
  if (!response.ok) {
    throw new Error(`Could not load renewal reminders (${response.status}).`)
  }
  const ids = await response.json()
  return Array.isArray(ids) ? ids.map(String) : []
}

export async function setContractReminder(contractId, enabled = true) {
  if (isDemoSession()) {
    await delay(60)
    const current = new Set(readReminders())
    const key = String(contractId)
    if (enabled) current.add(key)
    else current.delete(key)
    const next = Array.from(current)
    writeReminders(next)
    return next
  }

  const response = await fetch(
    `${API_BASE_URL}/api/renewals/reminders/${encodeURIComponent(contractId)}?enabled=${Boolean(enabled)}`,
    {
      method: 'PUT',
      credentials: 'include',
    }
  )
  if (!response.ok) {
    let message = `Could not update reminder (${response.status}).`
    try {
      const body = await response.json()
      if (body?.message) message = body.message
    } catch {
      // Ignore parse error
    }
    throw new Error(message)
  }
  const ids = await response.json()
  return Array.isArray(ids) ? ids.map(String) : []
}
