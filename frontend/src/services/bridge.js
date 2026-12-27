// ClauseFlow — Contract Bridge service (SignFlow, DealLink, HookPoint)
// Uses Spring Boot REST APIs in Real Mode and localStorage in Demo Mode.

import { getCurrentUser, isDemoSession } from './auth'
import { getContracts, updateContractStatus } from './contracts'

const API_BASE_URL = 'http://localhost:8080'
const SIGNFLOW_KEY = 'clauseflow_signflow_envelopes'
const DEALLINK_KEY = 'clauseflow_deallink_state'
const HOOKPOINT_KEY = 'clauseflow_hookpoint_state'

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchBridgeJson(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
    })
  } catch {
    throw new Error('Cannot reach the ClauseFlow backend at http://localhost:8080.')
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`
    try {
      const body = await response.json()
      if (typeof body?.message === 'string' && body.message.trim()) {
        message = body.message.trim()
      }
    } catch {
      // Ignore parse errors
    }
    throw new Error(message)
  }

  return response.json()
}

// ---------------- SIGNFLOW ----------------

function formatDisplayNameFromEmail(email = '') {
  const local = String(email).split('@')[0] || ''
  if (!local) return 'Contract Owner'
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function resolvePrimarySigner(contract) {
  const currentUser = getCurrentUser()
  const isDemo = isDemoSession()
  const rawEmail =
    contract.createdBy ||
    (String(contract.owner || '').includes('@') ? contract.owner : '') ||
    (currentUser?.email || '')

  const email = rawEmail || (isDemo ? 'internal.legal@clauseflow.demo' : 'legal@clauseflow.com')

  let name = ''
  if (currentUser?.email && currentUser.email.toLowerCase() === email.toLowerCase() && currentUser.name) {
    name = currentUser.name
  } else if (contract.owner && !String(contract.owner).includes('@')) {
    name = contract.owner
  } else {
    name = formatDisplayNameFromEmail(email)
  }

  return { name, email }
}

function buildDefaultEnvelope(contract) {
  const isExecuted = contract.status === 'Executed' || contract.status === 'Signed'
  const primary = resolvePrimarySigner(contract)
  const counterpartyEmail = isDemoSession()
    ? 'contracts@counterparty.demo'
    : `contracts@${String(contract.counterparty || 'counterparty')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
        .slice(0, 20) || 'client'}.com`

  const signers = [
    {
      id: `${contract.id}-s1`,
      order: 1,
      name: primary.name,
      email: primary.email,
      role: 'Internal Approver',
      status: isExecuted ? 'Signed' : 'Pending',
      signedAt: isExecuted ? `${contract.lastUpdated}T10:15:00.000Z` : null,
    },
    {
      id: `${contract.id}-s2`,
      order: 2,
      name: `${contract.counterparty} Authorized Signer`,
      email: counterpartyEmail,
      role: 'Counterparty',
      status: isExecuted ? 'Signed' : 'Waiting',
      signedAt: isExecuted ? `${contract.lastUpdated}T14:40:00.000Z` : null,
    },
  ]

  const timeline = isExecuted
    ? [
        {
          id: `${contract.id}-ev-done`,
          title: 'Envelope completed & executed',
          when: `${contract.lastUpdated}T14:40:00.000Z`,
          detail: 'All required signatures captured.',
        },
        {
          id: `${contract.id}-ev-s2`,
          title: `${signers[1].name} signed`,
          when: `${contract.lastUpdated}T14:40:00.000Z`,
          detail: 'Order 2 completed.',
        },
        {
          id: `${contract.id}-ev-s1`,
          title: `${signers[0].name} signed`,
          when: `${contract.lastUpdated}T10:15:00.000Z`,
          detail: 'Order 1 completed.',
        },
      ]
    : [
        {
          id: `${contract.id}-ev-init`,
          title:
            contract.status === 'Approved'
              ? 'Ready for signatures'
              : `Awaiting approval (currently ${contract.status})`,
          when: `${contract.lastUpdated}T09:00:00.000Z`,
          detail:
            contract.status === 'Approved'
              ? 'Envelope prepared for sequential signing.'
              : 'Move contract to Approved in FlowGate to enable signature simulation.',
        },
      ]

  return { contractId: contract.id, signers, timeline }
}

export async function getSigningEnvelope(contract) {
  await delay(80)
  if (!contract) return null
  const store = readJson(SIGNFLOW_KEY, {})
  const existing = store[contract.id]
  if (existing) {
    // Clean up any stale demo email left from earlier sessions on real contracts
    const primary = resolvePrimarySigner(contract)
    if (
      Array.isArray(existing.signers) &&
      existing.signers[0] &&
      existing.signers[0].email === 'internal.legal@clauseflow.demo' &&
      primary.email !== 'internal.legal@clauseflow.demo'
    ) {
      existing.signers[0] = {
        ...existing.signers[0],
        name: primary.name,
        email: primary.email,
      }
      store[contract.id] = existing
      writeJson(SIGNFLOW_KEY, store)
    }
    return existing
  }
  const seeded = buildDefaultEnvelope(contract)
  store[contract.id] = seeded
  writeJson(SIGNFLOW_KEY, store)
  return seeded
}

export async function simulateSignature(contract) {
  await delay(140)
  if (!contract) throw new Error('Contract not found.')
  if (contract.status !== 'Approved') {
    throw new Error('Only Approved contracts can simulate signatures.')
  }
  const store = readJson(SIGNFLOW_KEY, {})
  const env = store[contract.id] || buildDefaultEnvelope(contract)
  const pendingIdx = env.signers.findIndex((s) => s.status !== 'Signed')
  if (pendingIdx === -1) return { envelope: env, executedContract: null }

  const nowIso = new Date().toISOString()
  env.signers = env.signers.map((signer, idx) => {
    if (idx === pendingIdx) {
      return { ...signer, status: 'Signed', signedAt: nowIso }
    }
    if (idx === pendingIdx + 1 && signer.status === 'Waiting') {
      return { ...signer, status: 'Pending' }
    }
    return signer
  })

  const signedPerson = env.signers[pendingIdx]
  env.timeline = [
    {
      id: `${contract.id}-sig-${Date.now()}`,
      title: `${signedPerson.name} signed`,
      when: nowIso,
      detail: `Order ${signedPerson.order} completed.`,
    },
    ...env.timeline,
  ]

  const allSigned = env.signers.every((s) => s.status === 'Signed')
  let executedContract = null
  if (allSigned) {
    executedContract = await updateContractStatus(contract.id, 'Executed')
    env.timeline = [
      {
        id: `${contract.id}-exec-${Date.now()}`,
        title: 'Envelope executed',
        when: nowIso,
        detail: 'All signers completed. Status updated to Executed.',
      },
      ...env.timeline,
    ]
  }

  store[contract.id] = env
  writeJson(SIGNFLOW_KEY, store)
  return { envelope: env, executedContract }
}

// ---------------- DEALLINK ----------------

const DEFAULT_DEALLINK = {
  systems: [
    { id: 'salesforce', name: 'Salesforce CRM', category: 'CRM', connected: true, lastSync: '2026-12-22T15:20:00.000Z' },
    { id: 'hubspot', name: 'HubSpot Deals', category: 'CRM', connected: false, lastSync: null },
    { id: 'netsuite', name: 'NetSuite ERP', category: 'ERP', connected: true, lastSync: '2026-12-21T11:05:00.000Z' },
    { id: 'sap', name: 'SAP S/4HANA', category: 'ERP', connected: false, lastSync: null },
  ],
  logs: [
    {
      id: 'dl-seed-1',
      system: 'Salesforce CRM',
      message: 'Synced initial contract summaries and renewal dates.',
      status: 'Success',
      when: '2026-12-22T15:20:00.000Z',
    },
    {
      id: 'dl-seed-2',
      system: 'NetSuite ERP',
      message: 'Mapped invoice payment windows and contract values.',
      status: 'Success',
      when: '2026-12-21T11:05:00.000Z',
    },
  ],
}

export const FIELD_MAPPINGS = [
  { id: 'm1', source: 'contract.name', target: 'Opportunity.Contract_Title__c', direction: 'Push', status: 'Active' },
  { id: 'm2', source: 'contract.counterparty', target: 'Account.Name', direction: 'Bi-directional', status: 'Active' },
  { id: 'm3', source: 'contract.status', target: 'Deal.CLM_Stage__c', direction: 'Push', status: 'Active' },
  { id: 'm4', source: 'contract.value', target: 'Opportunity.Amount', direction: 'Pull', status: 'Active' },
  { id: 'm5', source: 'contract.expiryDate', target: 'Subscription.Renewal_Date__c', direction: 'Push', status: 'Active' },
]

export async function getDealLinkState() {
  if (isDemoSession()) {
    await delay(80)
    return readJson(DEALLINK_KEY, DEFAULT_DEALLINK)
  }
  return fetchBridgeJson('/api/deallink', { method: 'GET' })
}

export async function toggleDealLinkSystem(systemId) {
  if (isDemoSession()) {
    await delay(80)
    const state = readJson(DEALLINK_KEY, DEFAULT_DEALLINK)
    const nowIso = new Date().toISOString()
    let toggledSys = null
    state.systems = state.systems.map((sys) => {
      if (sys.id !== systemId) return sys
      const nextConnected = !sys.connected
      toggledSys = {
        ...sys,
        connected: nextConnected,
        lastSync: nextConnected && !sys.lastSync ? nowIso : sys.lastSync,
      }
      return toggledSys
    })
    if (toggledSys) {
      state.logs = [
        {
          id: `dl-${Date.now()}`,
          system: toggledSys.name,
          message: toggledSys.connected
            ? `Connected ${toggledSys.name} integration.`
            : `Paused ${toggledSys.name} integration.`,
          status: 'Success',
          when: nowIso,
        },
        ...state.logs,
      ]
    }
    writeJson(DEALLINK_KEY, state)
    return state
  }

  return fetchBridgeJson(`/api/deallink/systems/${encodeURIComponent(systemId)}/toggle`, {
    method: 'POST',
  })
}

export async function simulateDealLinkSync(systemId) {
  if (isDemoSession()) {
    await delay(160)
    const [state, contracts] = await Promise.all([
      Promise.resolve(readJson(DEALLINK_KEY, DEFAULT_DEALLINK)),
      getContracts(),
    ])
    const sys = state.systems.find((s) => s.id === systemId)
    if (!sys || !sys.connected) {
      throw new Error('Connect this system before syncing.')
    }
    const nowIso = new Date().toISOString()
    state.systems = state.systems.map((s) =>
      s.id === systemId ? { ...s, lastSync: nowIso } : s
    )
    state.logs = [
      {
        id: `dl-${Date.now()}`,
        system: sys.name,
        message: `Synced ${contracts.length} contract records with ${sys.name}.`,
        status: 'Success',
        when: nowIso,
      },
      ...state.logs,
    ]
    writeJson(DEALLINK_KEY, state)
    return state
  }

  return fetchBridgeJson(`/api/deallink/systems/${encodeURIComponent(systemId)}/sync`, {
    method: 'POST',
  })
}

// ---------------- HOOKPOINT ----------------

export const WEBHOOK_ENDPOINTS = [
  { id: 'ep1', method: 'POST', path: 'https://api.clauseflow.demo/v1/webhooks/contracts', status: 'Active' },
  { id: 'ep2', method: 'POST', path: 'https://api.clauseflow.demo/v1/webhooks/renewals', status: 'Active' },
  { id: 'ep3', method: 'GET', path: 'https://api.clauseflow.demo/v1/contracts', status: 'Ready' },
]

export const WEBHOOK_EVENTS = [
  {
    id: 'contract.created',
    label: 'Contract created',
    description: 'Sends an update when a new contract is added.',
    previewSentence: 'A new contract draft has been created and is ready for review.',
    eventStatus: 'Draft',
  },
  {
    id: 'contract.approved',
    label: 'Contract approved',
    description: 'Sends an update when Legal or Admin approves a contract.',
    previewSentence: 'Legal or Admin has approved this contract for signing.',
    eventStatus: 'Approved',
  },
  {
    id: 'contract.executed',
    label: 'Contract signed',
    description: 'Sends an update once everyone finishes signing.',
    previewSentence: 'All signers have finished signing this contract.',
    eventStatus: 'Executed',
  },
  {
    id: 'renewal.upcoming',
    label: 'Renewal coming up',
    description: 'Sends an alert when a contract expires within 30 days.',
    previewSentence: 'This contract is approaching its renewal date soon.',
    eventStatus: null,
  },
  {
    id: 'role.updated',
    label: 'Role changed',
    description: 'Sends an update when team permissions are changed.',
    previewSentence: 'Permissions were updated for a workspace role.',
    eventStatus: null,
  },
]

const DEFAULT_HOOKPOINT = {
  enabledEvents: {
    'contract.created': true,
    'contract.approved': true,
    'contract.executed': true,
    'renewal.upcoming': true,
    'role.updated': false,
  },
  appAddress: '',
}

export async function getHookPointState() {
  if (isDemoSession()) {
    await delay(80)
    const stored = readJson(HOOKPOINT_KEY, DEFAULT_HOOKPOINT)
    return {
      enabledEvents: { ...DEFAULT_HOOKPOINT.enabledEvents, ...(stored?.enabledEvents || {}) },
      appAddress: typeof stored?.appAddress === 'string' ? stored.appAddress : '',
    }
  }

  const data = await fetchBridgeJson('/api/webhooks/settings', { method: 'GET' })
  return {
    enabledEvents: { ...DEFAULT_HOOKPOINT.enabledEvents, ...(data?.enabledEvents || {}) },
    appAddress: typeof data?.targetUrl === 'string' ? data.targetUrl : '',
  }
}

export async function toggleHookPointEvent(eventId) {
  const current = await getHookPointState()
  const nextEvents = {
    ...current.enabledEvents,
    [eventId]: !current.enabledEvents[eventId],
  }

  if (isDemoSession()) {
    await delay(60)
    const nextState = { ...current, enabledEvents: nextEvents }
    writeJson(HOOKPOINT_KEY, nextState)
    return nextState
  }

  const saved = await fetchBridgeJson('/api/webhooks/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabledEvents: nextEvents }),
  })
  return {
    enabledEvents: { ...DEFAULT_HOOKPOINT.enabledEvents, ...(saved?.enabledEvents || {}) },
    appAddress: typeof saved?.targetUrl === 'string' ? saved.targetUrl : current.appAddress,
  }
}

export async function saveHookPointAddress(appAddress) {
  const cleanUrl = (appAddress || '').trim()

  if (isDemoSession()) {
    await delay(60)
    const state = await getHookPointState()
    state.appAddress = cleanUrl
    writeJson(HOOKPOINT_KEY, state)
    return state
  }

  const saved = await fetchBridgeJson('/api/webhooks/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetUrl: cleanUrl }),
  })
  return {
    enabledEvents: { ...DEFAULT_HOOKPOINT.enabledEvents, ...(saved?.enabledEvents || {}) },
    appAddress: typeof saved?.targetUrl === 'string' ? saved.targetUrl : cleanUrl,
  }
}

export async function sendTestWebhookEvent({ eventType, targetUrl, contract }) {
  const payload = buildSamplePayload(eventType, contract)
  if (isDemoSession()) {
    await delay(140)
    return {
      ok: true,
      statusCode: 200,
      message: `Simulated test event dispatched for ${eventType}.`,
      targetUrl: targetUrl || 'https://example.com/webhooks',
      sentAt: new Date().toISOString(),
    }
  }

  return fetchBridgeJson('/api/webhooks/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventType,
      targetUrl: (targetUrl || '').trim(),
      payload: payload.data,
    }),
  })
}

export function getEventPreviewStatus(eventId, contract) {
  const meta = WEBHOOK_EVENTS.find((ev) => ev.id === eventId)
  if (meta?.eventStatus) return meta.eventStatus
  return contract?.status === 'Signed' ? 'Executed' : contract?.status || 'Draft'
}

export function buildSamplePayload(eventId, contract) {
  const matchedStatus = getEventPreviewStatus(eventId, contract)
  return {
    id: `evt_cf_${eventId.replace('.', '_')}`,
    event: eventId,
    timestamp: new Date().toISOString(),
    data: {
      contractId: contract?.id || 'c1',
      name: contract?.name || 'Master Services Agreement',
      counterparty: contract?.counterparty || 'Northstar Logistics Ltd.',
      status: matchedStatus,
      expiryDate: contract?.expiryDate || '2027-03-15',
    },
  }
}
