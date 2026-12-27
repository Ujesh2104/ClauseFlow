// ClauseFlow — Centralized approval workflow rules & history service
// Async functions persist in localStorage so a backend API can swap in cleanly later.

import { getContractById, updateContractStatus } from './contracts'
import { can, getRolesWithAction } from './roles'

export const WORKFLOW_STAGES = ['Draft', 'In Review', 'Approved', 'Executed']

const HISTORY_STORAGE_KEY = 'clauseflow_workflow_history'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Treat any legacy "Signed" status as "Executed" everywhere
export function normalizeStage(status) {
  if (status === 'Signed') return 'Executed'
  if (WORKFLOW_STAGES.includes(status)) return status
  return 'Draft'
}

// Strict transition table — no stage skipping allowed; permissions sourced from roles.js can()
const TRANSITIONS = {
  Draft: [
    {
      id: 'submit',
      label: 'Submit for review',
      toStage: 'In Review',
      permission: 'submit',
      commentRequired: false,
      confirm: false,
      tone: 'primary',
      historyAction: 'Submitted for review',
    },
  ],
  'In Review': [
    {
      id: 'approve',
      label: 'Approve',
      toStage: 'Approved',
      permission: 'approve',
      commentRequired: false,
      confirm: true,
      tone: 'primary',
      historyAction: 'Approved contract',
    },
    {
      id: 'send-back',
      label: 'Send back',
      toStage: 'Draft',
      permission: 'approve',
      commentRequired: true,
      confirm: false,
      tone: 'secondary',
      historyAction: 'Sent back to Draft',
    },
  ],
  Approved: [
    {
      id: 'mark-executed',
      label: 'Mark executed',
      toStage: 'Executed',
      permission: 'execute',
      commentRequired: false,
      confirm: true,
      tone: 'primary',
      historyAction: 'Marked as Executed',
    },
  ],
  Executed: [],
}

export function formatRoleRequirement(roles = []) {
  if (roles.length === 0) return ''
  if (roles.length === 1) return roles[0]
  if (roles.length === 2) return `${roles[0]} or ${roles[1]}`
  return `${roles.slice(0, -1).join(', ')}, or ${roles[roles.length - 1]}`
}

export function getNextActionBy(stage) {
  const normalized = normalizeStage(stage)
  const list = TRANSITIONS[normalized] || []
  if (list.length === 0) return 'Completed'
  return formatRoleRequirement(getRolesWithAction(list[0].permission))
}

export function getAvailableTransitions(stage, role) {
  const normalized = normalizeStage(stage)
  const list = TRANSITIONS[normalized] || []
  return list.map((transition) => {
    const allowed = can(role, transition.permission)
    const allowedRoles = getRolesWithAction(transition.permission)
    return {
      ...transition,
      allowed,
      allowedRoles,
      requiredRoleText: formatRoleRequirement(allowedRoles),
    }
  })
}

export function computeStageCounts(contracts = []) {
  const counts = {
    Draft: 0,
    'In Review': 0,
    Approved: 0,
    Executed: 0,
  }
  for (const contract of contracts) {
    const stage = normalizeStage(contract?.status)
    counts[stage] += 1
  }
  return counts
}

function readHistoryStore() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeHistoryStore(store) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage errors
  }
}

function seedHistoryForContract(contract) {
  const stage = normalizeStage(contract.status)
  const who = contract.owner || 'System'
  const when = contract.lastUpdated ? `${contract.lastUpdated}T09:00:00.000Z` : new Date().toISOString()

  const stageLabel =
    stage === 'Executed'
      ? 'Marked as Executed'
      : stage === 'Approved'
        ? 'Approved contract'
        : stage === 'In Review'
          ? 'Submitted for review'
          : 'Created Draft'

  return [
    {
      id: `${contract.id}-init`,
      who,
      what: stageLabel,
      when,
      comment: '',
      stage,
    },
  ]
}

export async function getWorkflowHistory(contractId) {
  await delay(80)
  if (!contractId) return []
  const store = readHistoryStore()
  if (Array.isArray(store[contractId]) && store[contractId].length > 0) {
    return store[contractId].map((entry) => ({ ...entry }))
  }
  const contract = await getContractById(contractId)
  if (!contract) return []
  const seeded = seedHistoryForContract(contract)
  store[contractId] = seeded
  writeHistoryStore(store)
  return seeded.map((entry) => ({ ...entry }))
}

export async function transitionContractStatus({
  contractId,
  transitionId,
  role,
  comment = '',
}) {
  await delay(140)
  const contract = await getContractById(contractId)
  if (!contract) {
    throw new Error('Contract not found.')
  }

  const currentStage = normalizeStage(contract.status)
  const available = TRANSITIONS[currentStage] || []
  const rule = available.find((item) => item.id === transitionId)
  if (!rule) {
    throw new Error('That stage transition is not allowed.')
  }
  if (!can(role, rule.permission)) {
    throw new Error(`Requires ${formatRoleRequirement(getRolesWithAction(rule.permission))} role.`)
  }

  const cleanComment = comment.trim()
  if (rule.commentRequired && !cleanComment) {
    throw new Error('Please enter a comment before sending back.')
  }

  const updatedContract = await updateContractStatus(contractId, rule.toStage, cleanComment)

  const store = readHistoryStore()
  const existing =
    Array.isArray(store[contractId]) && store[contractId].length > 0
      ? store[contractId]
      : seedHistoryForContract(contract)

  const entry = {
    id: `${contractId}-${Date.now()}`,
    who: role,
    what: rule.historyAction,
    when: new Date().toISOString(),
    comment: cleanComment,
    stage: rule.toStage,
  }

  const nextHistory = [entry, ...existing]
  store[contractId] = nextHistory
  writeHistoryStore(store)

  return {
    contract: updatedContract,
    history: nextHistory.map((item) => ({ ...item })),
  }
}
