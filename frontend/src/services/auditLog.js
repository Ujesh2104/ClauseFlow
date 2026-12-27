// ClauseFlow — Local demo audit log service (TrustLog)
// Reads live recorded workflow events + role/contract updates from localStorage
// and merges them into a unified timeline with CSV export support.

import { formatDateTime } from '../utils/formatDate'
import { canAccessRoute, getActiveDemoRole } from './roles'

const AUDIT_STORAGE_KEY = 'clauseflow_audit_log'
const WORKFLOW_HISTORY_KEY = 'clauseflow_workflow_history'
const OVERRIDES_KEY = 'clauseflow_contract_status_overrides'

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage errors
  }
}

const SEEDED_EVENTS = [
  {
    id: 'tl-seed-1',
    category: 'Status',
    actor: 'Priya Nair',
    target: 'Master Services Agreement',
    action: 'Submitted for review',
    detail: 'Initial draft routed from Sales to Legal.',
    when: '2026-12-22T09:15:00.000Z',
  },
  {
    id: 'tl-seed-2',
    category: 'Approval',
    actor: 'Ananya Rao',
    target: 'Onboarding SOW',
    action: 'Approved contract',
    detail: 'Scope and acceptance criteria cleared for execution.',
    when: '2026-12-20T14:30:00.000Z',
  },
  {
    id: 'tl-seed-3',
    category: 'Status',
    actor: 'Karan Kulkarni',
    target: 'Vendor NDA',
    action: 'Marked as Executed',
    detail: 'Mutual NDA completed and archived in ClauseVault.',
    when: '2026-12-18T11:45:00.000Z',
  },
  {
    id: 'tl-seed-4',
    category: 'Renewal',
    actor: 'System',
    target: 'Onboarding SOW',
    action: 'Entered 30-day renewal window',
    detail: 'Expiry date flagged inside RenewRadar (2027-01-15).',
    when: '2026-12-16T08:00:00.000Z',
  },
  {
    id: 'tl-seed-5',
    category: 'Role',
    actor: 'Admin',
    target: 'RoleKey Matrix',
    action: 'Initialized default role permissions',
    detail: 'Admin (locked), Legal (6 permissions), Sales (3 permissions).',
    when: '2026-12-15T09:00:00.000Z',
  },
]

export async function recordAuditEvent({
  category = 'Status',
  actor = 'Demo user',
  target = 'Workspace',
  action = 'Updated record',
  detail = '',
}) {
  const existing = readJson(AUDIT_STORAGE_KEY, [])
  const entry = {
    id: `tl-${Date.now()}`,
    category,
    actor,
    target,
    action,
    detail,
    when: new Date().toISOString(),
  }
  const next = [entry, ...(Array.isArray(existing) ? existing : [])]
  writeJson(AUDIT_STORAGE_KEY, next)
  return entry
}

export async function getAuditLog(contracts = []) {
  await delay(100)
  if (!canAccessRoute(getActiveDemoRole(), '/features/audit-trail')) {
    return []
  }
  const contractNameById = new Map(contracts.map((c) => [c.id, c.name]))
  const custom = readJson(AUDIT_STORAGE_KEY, [])
  const wfHistory = readJson(WORKFLOW_HISTORY_KEY, {})
  const overrides = readJson(OVERRIDES_KEY, {})

  const combined = [...(Array.isArray(custom) ? custom : [])]

  // Include live workflow history entries recorded in FlowGate
  if (wfHistory && typeof wfHistory === 'object') {
    for (const [contractId, list] of Object.entries(wfHistory)) {
      if (!Array.isArray(list)) continue
      for (const item of list) {
        if (String(item.id || '').endsWith('-init')) continue
        const isApproval = /approve|sent back/i.test(item.what || '')
        combined.push({
          id: `wf-${item.id}`,
          category: isApproval ? 'Approval' : 'Status',
          actor: item.who || 'Demo role',
          target: contractNameById.get(contractId) || contractId,
          action: item.what || 'Stage changed',
          detail: item.comment ? `“${item.comment}”` : `Moved to ${item.stage || ''}.`,
          when: item.when || new Date().toISOString(),
        })
      }
    }
  }

  // Include renewal overrides recorded in RenewRadar
  if (overrides && typeof overrides === 'object') {
    for (const [contractId, patch] of Object.entries(overrides)) {
      if (patch?.expiryDate) {
        combined.push({
          id: `ren-${contractId}-${patch.expiryDate}`,
          category: 'Renewal',
          actor: 'Legal / Admin',
          target: contractNameById.get(contractId) || contractId,
          action: 'Updated renewal expiry date',
          detail: `New expiry date set to ${patch.expiryDate}.`,
          when: patch.lastUpdated ? `${patch.lastUpdated}T12:00:00.000Z` : new Date().toISOString(),
        })
      }
    }
  }

  // Merge seeded baseline events
  combined.push(...SEEDED_EVENTS)

  // Sort newest first
  return combined.sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime())
}

function csvEscape(value) {
  const str = String(value ?? '')
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildAuditCsv(entries = []) {
  const header = ['Timestamp', 'Category', 'Actor', 'Target', 'Action', 'Details']
  const rows = entries.map((e) => [
    formatDateTime(e.when),
    e.category,
    e.actor,
    e.target,
    e.action,
    e.detail || '',
  ])
  return [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n')
}
