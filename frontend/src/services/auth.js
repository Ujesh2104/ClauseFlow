// ClauseFlow — Hybrid Auth Service (Spring Boot HttpOnly cookie + Demo Mode localStorage)

const API_BASE_URL = 'http://localhost:8080'

const USERS_KEY = 'clauseflow_users'
const SESSION_KEY = 'clauseflow_session'
const SESSION_KEYS = ['clauseflow_session', 'currentUser', 'token', 'authToken']
const VALID_ROLES = ['Admin', 'Sales', 'Legal']
export const SELF_REGISTER_ROLES = ['Sales', 'Legal', 'Admin']

export const DEMO_ACCOUNTS = [
  {
    id: 'demo-admin',
    name: 'Priya Nair',
    email: 'admin@demo.clauseflow',
    password: 'DemoAdmin123!',
    role: 'Admin',
    canLine: 'Manage users and roles, and view every workspace page including TrustLog.',
    cannotLine: 'Full demo simulation access across all workspace modules.',
  },
  {
    id: 'demo-legal',
    name: 'Ananya Rao',
    email: 'legal@demo.clauseflow',
    password: 'DemoLegal123!',
    role: 'Legal',
    canLine: 'View all contracts, approve, send back, execute, renew, and use Lens, SignFlow & Pulse.',
    cannotLine: 'Full demo simulation access across workspace modules.',
  },
  {
    id: 'demo-sales',
    name: 'Rohan Mehta',
    email: 'sales@demo.clauseflow',
    password: 'DemoSales123!',
    role: 'Sales',
    canLine: 'Create and submit contracts using Vault, ClauseTree, SnapTrail, FlowGate, RenewRadar & Lens.',
    cannotLine: 'Full demo simulation access across workspace modules.',
  },
]

const DEMO_EMAILS = new Set(DEMO_ACCOUNTS.map((a) => a.email.toLowerCase()))

export const DEMO_DATA_RESET_KEYS = [
  'clauseflow_contract_status_overrides',
  'clauseflow_demo_created_contracts',
  'clauseflow_workflow_history',
  'clauseflow_renewal_reminders',
  'clauseflow_role_permissions',
  'clauseflow_role_permissions_v2',
  'clauseflow_role_permissions_v3',
  'clauseflow_role_members',
  'clauseflow_playbook_rules',
  'clauseflow_signflow_envelopes',
  'clauseflow_deallink_state',
  'clauseflow_hookpoint_state',
  'clauseflow_audit_log',
]

export function isDemoEmail(email) {
  return DEMO_EMAILS.has(String(email || '').trim().toLowerCase())
}

export function normalizeRole(role) {
  const raw = String(role || '').trim()
  if (VALID_ROLES.includes(raw)) return raw
  const upper = raw.toUpperCase()
  if (upper === 'ADMIN') return 'Admin'
  if (upper === 'LEGAL') return 'Legal'
  if (upper === 'SALES') return 'Sales'
  return 'Sales'
}

function toBackendRole(role) {
  return normalizeRole(role).toUpperCase()
}

export function getDashboardPathForRole(role) {
  const normalized = normalizeRole(role)
  if (normalized === 'Admin') return '/dashboard/admin'
  if (normalized === 'Legal') return '/dashboard/legal'
  return '/dashboard/sales'
}

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeUsers(users) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users))
  } catch {
    // ignore storage errors
  }
}

async function hashPassword(password) {
  const data = new TextEncoder().encode(password)
  const digest = await crypto.subtle.digest('SHA-256', data)
  const bytes = Array.from(new Uint8Array(digest))
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('')
}

let seedPromise = null

export async function ensureDemoAccounts() {
  if (seedPromise) return seedPromise
  seedPromise = (async () => {
    const existing = readUsers()
    let changed = false
    const next = [...existing]
    const existingEmails = new Set(next.map((u) => String(u?.email || '').trim().toLowerCase()))

    for (const demo of DEMO_ACCOUNTS) {
      if (!existingEmails.has(demo.email)) {
        const passwordHash = await hashPassword(demo.password)
        next.push({
          id: demo.id,
          name: demo.name,
          email: demo.email,
          role: demo.role,
          isDemo: true,
          passwordHash,
          createdAt: '2026-12-01T00:00:00.000Z',
        })
        changed = true
      }
    }

    if (changed) {
      writeUsers(next)
    }
  })().finally(() => {
    seedPromise = null
  })
  return seedPromise
}

export async function resetDemoData() {
  logout()
  for (const key of DEMO_DATA_RESET_KEYS) {
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore storage errors
    }
  }
  const nonDemoUsers = readUsers().filter((u) => !isDemoEmail(u?.email))
  const seeded = []
  for (const demo of DEMO_ACCOUNTS) {
    const passwordHash = await hashPassword(demo.password)
    seeded.push({
      id: demo.id,
      name: demo.name,
      email: demo.email,
      role: demo.role,
      isDemo: true,
      passwordHash,
      createdAt: '2026-12-01T00:00:00.000Z',
    })
  }
  writeUsers([...seeded, ...nonDemoUsers])
  return { ok: true }
}

async function parseErrorMessage(response, fallback) {
  try {
    const contentType = response.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      const data = await response.json()
      if (typeof data?.message === 'string' && data.message.trim()) {
        return data.message.trim()
      }
      if (typeof data?.detail === 'string' && data.detail.trim()) {
        return data.detail.trim()
      }
      return fallback
    }
    const text = (await response.text()).trim()
    return text || fallback
  } catch {
    return fallback
  }
}

export async function register(name, email, password, role) {
  await ensureDemoAccounts()

  const cleanName = name.trim()
  const cleanEmail = email.trim().toLowerCase()
  const uiRole = normalizeRole(role)

  if (!cleanName || !cleanEmail || !password) {
    throw new Error('All fields are required.')
  }
  if (!SELF_REGISTER_ROLES.includes(uiRole)) {
    throw new Error('Please choose Sales, Legal, or Admin.')
  }
  if (isDemoEmail(cleanEmail)) {
    throw new Error('This email is reserved for a demo account.')
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cleanName,
        email: cleanEmail,
        password,
        role: toBackendRole(uiRole),
      }),
    })

    if (!response.ok) {
      const msg = await parseErrorMessage(response, 'Unable to create account.')
      throw new Error(msg)
    }

    const created = await response.json()
    return {
      id: String(created.id),
      name: created.name,
      email: created.email,
      role: normalizeRole(created.role),
    }
  } catch (err) {
    // Only fall back to localStorage registration when the backend is unreachable
    if (!(err instanceof TypeError)) {
      throw err
    }

    const users = readUsers()
    if (users.some((user) => String(user.email || '').toLowerCase() === cleanEmail)) {
      throw new Error('An account with this email already exists.')
    }

    const passwordHash = await hashPassword(password)
    const newUser = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name: cleanName,
      email: cleanEmail,
      role: uiRole,
      isDemo: false,
      passwordHash,
      createdAt: new Date().toISOString(),
    }

    writeUsers([...users, newUser])

    return {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
    }
  }
}

export async function login(email, password) {
  await ensureDemoAccounts()

  const cleanEmail = email.trim().toLowerCase()

  if (!cleanEmail || !password) {
    throw new Error('Incorrect email or password.')
  }

  // 1. Demo accounts stay strictly in offline Demo Mode
  if (isDemoEmail(cleanEmail)) {
    const users = readUsers()
    const found = users.find((user) => String(user.email || '').toLowerCase() === cleanEmail)
    if (!found) {
      throw new Error('Incorrect email or password.')
    }
    const passwordHash = await hashPassword(password)
    if (found.passwordHash !== passwordHash) {
      throw new Error('Incorrect email or password.')
    }
    const session = {
      id: found.id,
      name: found.name,
      email: found.email,
      role: normalizeRole(found.role),
      isDemo: true,
      mode: 'demo',
      loggedInAt: new Date().toISOString(),
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('clauseflow:auth-changed'))
    return session
  }

  // 2. Real Mode: authenticate against Spring Boot so cf_token HttpOnly cookie is set
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, password }),
    })

    if (!response.ok) {
      const msg = await parseErrorMessage(response, 'Incorrect email or password.')
      throw new Error(msg)
    }

    const user = await response.json()
    const session = {
      id: String(user.id),
      name: user.name,
      email: user.email,
      role: normalizeRole(user.role),
      isDemo: false,
      mode: 'real',
      loggedInAt: new Date().toISOString(),
    }

    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('clauseflow:auth-changed'))
    return session
  } catch (err) {
    // If backend responded with an HTTP error (401/403/etc.), surface it directly
    if (!(err instanceof TypeError)) {
      throw err
    }

    // Fallback when backend is offline: allow localStorage accounts created offline
    const users = readUsers()
    const found = users.find((user) => String(user.email || '').toLowerCase() === cleanEmail)
    if (!found) {
      throw new Error('Backend is offline and no local account matched these credentials.')
    }

    const passwordHash = await hashPassword(password)
    if (found.passwordHash !== passwordHash) {
      throw new Error('Incorrect email or password.')
    }

    const session = {
      id: found.id,
      name: found.name,
      email: found.email,
      role: normalizeRole(found.role),
      isDemo: true,
      mode: 'demo',
      loggedInAt: new Date().toISOString(),
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('clauseflow:auth-changed'))
    return session
  }
}

export function logout() {
  fetch(`${API_BASE_URL}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  }).catch(() => {})

  for (const key of SESSION_KEYS) {
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore storage errors
    }
    try {
      sessionStorage.removeItem(key)
    } catch {
      // ignore storage errors
    }
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('clauseflow:auth-changed'))
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.id ||
      typeof parsed.email !== 'string' ||
      !parsed.email.trim()
    ) {
      return null
    }
    const demoFlag =
      parsed.mode === 'real'
        ? false
        : Boolean(parsed.isDemo) || isDemoEmail(parsed.email)
    return {
      ...parsed,
      id: String(parsed.id),
      isDemo: demoFlag,
      mode: demoFlag ? 'demo' : 'real',
      role: normalizeRole(parsed.role),
    }
  } catch {
    return null
  }
}

export function isDemoSession() {
  const session = getSession()
  if (!session) return false
  return Boolean(session.isDemo) || session.mode === 'demo' || isDemoEmail(session.email)
}

export function getCurrentUser() {
  const session = getSession()
  if (!session) return null
  const { id, name, email, role, isDemo, mode, loggedInAt } = session
  return {
    id,
    name,
    email,
    role: normalizeRole(role),
    isDemo,
    mode,
    loggedInAt,
  }
}
