// ClauseFlow — Demo-only client auth service (localStorage + SHA-256 via Web Crypto)

const USERS_KEY = 'clauseflow_users'
const SESSION_KEY = 'clauseflow_session'
const SESSION_KEYS = ['clauseflow_session', 'currentUser', 'token', 'authToken']
const VALID_ROLES = ['Admin', 'Sales', 'Legal']

export function normalizeRole(role) {
  return VALID_ROLES.includes(role) ? role : 'Sales'
}

export function getDashboardPathForRole(role) {
  const safe = normalizeRole(role)
  if (safe === 'Admin') return '/dashboard/admin'
  if (safe === 'Legal') return '/dashboard/legal'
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
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

async function hashPassword(password) {
  const data = new TextEncoder().encode(password)
  const digest = await crypto.subtle.digest('SHA-256', data)
  const bytes = Array.from(new Uint8Array(digest))
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function register(name, email, password, role) {
  const cleanName = name.trim()
  const cleanEmail = email.trim().toLowerCase()

  if (!cleanName || !cleanEmail || !password) {
    throw new Error('All fields are required.')
  }
  if (!VALID_ROLES.includes(role)) {
    throw new Error('Please select a role.')
  }

  const users = readUsers()
  if (users.some((user) => user.email === cleanEmail)) {
    throw new Error('An account with this email already exists.')
  }

  const passwordHash = await hashPassword(password)
  const newUser = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name: cleanName,
    email: cleanEmail,
    role,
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

export async function login(email, password) {
  const cleanEmail = email.trim().toLowerCase()

  if (!cleanEmail || !password) {
    throw new Error('Incorrect email or password.')
  }

  const users = readUsers()
  const found = users.find((user) => user.email === cleanEmail)
  if (!found) {
    throw new Error('Incorrect email or password.')
  }

  const passwordHash = await hashPassword(password)
  if (found.passwordHash !== passwordHash) {
    throw new Error('Incorrect email or password.')
  }

  // Old accounts without a role default to Sales
  const role = normalizeRole(found.role)
  const session = {
    id: found.id,
    name: found.name,
    email: found.email,
    role,
    loggedInAt: new Date().toISOString(),
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

export function logout() {
  // Remove ONLY active session keys — preserve clauseflow_users and all app/contract data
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
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.id !== 'string' ||
      !parsed.id.trim() ||
      typeof parsed.email !== 'string' ||
      !parsed.email.trim()
    ) {
      return null
    }
    return {
      ...parsed,
      role: normalizeRole(parsed.role),
    }
  } catch {
    return null
  }
}

export function getCurrentUser() {
  const session = getSession()
  if (!session) return null
  // Explicitly return safe profile fields only — never expose passwordHash
  const { id, name, email, role, loggedInAt } = session
  return { id, name, email, role: normalizeRole(role), loggedInAt }
}
