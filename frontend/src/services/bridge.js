// ClauseFlow — Simulated Contract Bridge service (localStorage demo store)
// Zero external API calls or API keys. Async APIs allow backend replacement later.

import { getContracts, updateContractStatus } from './contracts'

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

// ---------------- SIGNFLOW ----------------

function buildDefaultEnvelope(contract) {
  const isExecuted = contract.status === 'Executed' || contract.status === 'Signed'
  const signers = [
    {
      id: `${contract.id}-s1`,
      order: 1,
      name: contract.owner || 'Priya Nair',
      email: 'internal.legal@clauseflow.demo',
      role: 'Internal Approver',
      status: isExecuted ? 'Signed' : 'Pending',
      signedAt: isExecuted ? `${contract.lastUpdated}T10:15:00.000Z` : null,
    },
    {
      id: `${contract.id}-s2`,
      order: 2,
      name: `${contract.counterparty} Authorized Signer`,
      email: 'contracts@counterparty.demo',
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
          detail: 'All required signatures captured (demo).',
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
  await delay(100)
  if (!contract) return null
  const store = readJson(SIGNFLOW_KEY, {})
  if (store[contract.id]) return store[contract.id]
  const seeded = buildDefaultEnvelope(contract)
  store[contract.id] = seeded
  writeJson(SIGNFLOW_KEY, store)
  return seeded
}

export async function simulateSignature(contract) {
  await delay(160)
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
      title: `${signedPerson.name} signed (simulated)`,
      when: nowIso,
      detail: `Order ${signedPerson.order} completed in demo mode.`,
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
      message: 'Synced 3 contract summaries and renewal dates (simulated).',
      status: 'Success',
      when: '2026-12-22T15:20:00.000Z',
    },
    {
      id: 'dl-seed-2',
      system: 'NetSuite ERP',
      message: 'Mapped invoice payment windows and contract values (simulated).',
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
  await delay(90)
  return readJson(DEALLINK_KEY, DEFAULT_DEALLINK)
}

export async function toggleDealLinkSystem(systemId) {
  await delay(80)
  const state = readJson(DEALLINK_KEY, DEFAULT_DEALLINK)
  state.systems = state.systems.map((sys) =>
    sys.id === systemId ? { ...sys, connected: !sys.connected } : sys
  )
  writeJson(DEALLINK_KEY, state)
  return state
}

export async function simulateDealLinkSync(systemId) {
  await delay(180)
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
      message: `Synced ${contracts.length} contract records (demo, no external call).`,
      status: 'Success',
      when: nowIso,
    },
    ...state.logs,
  ]
  writeJson(DEALLINK_KEY, state)
  return state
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
  await delay(80)
  const stored = readJson(HOOKPOINT_KEY, DEFAULT_HOOKPOINT)
  return {
    enabledEvents: { ...DEFAULT_HOOKPOINT.enabledEvents, ...(stored?.enabledEvents || {}) },
    appAddress: typeof stored?.appAddress === 'string' ? stored.appAddress : '',
  }
}

export async function toggleHookPointEvent(eventId) {
  await delay(60)
  const state = await getHookPointState()
  state.enabledEvents = {
    ...state.enabledEvents,
    [eventId]: !state.enabledEvents[eventId],
  }
  writeJson(HOOKPOINT_KEY, state)
  return state
}

export async function saveHookPointAddress(appAddress) {
  await delay(60)
  const state = await getHookPointState()
  state.appAddress = (appAddress || '').trim()
  writeJson(HOOKPOINT_KEY, state)
  return state
}

export function getEventPreviewStatus(eventId, contract) {
  const meta = WEBHOOK_EVENTS.find((ev) => ev.id === eventId)
  if (meta?.eventStatus) return meta.eventStatus
  return contract?.status === 'Signed' ? 'Executed' : contract?.status || 'Draft'
}

export function buildSamplePayload(eventId, contract) {
  const matchedStatus = getEventPreviewStatus(eventId, contract)
  return {
    id: `evt_demo_${eventId.replace('.', '_')}`,
    event: eventId,
    demoMode: true,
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
