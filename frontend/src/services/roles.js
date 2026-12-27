// ClauseFlow — Single source of truth for RBAC permissions, route access, and members
// Shared across routes, sidebar, dashboard links, action buttons, RoleKey, and services.

import { getCurrentUser, isDemoSession, normalizeRole } from './auth'

const API_BASE_URL = 'http://localhost:8080'

export const ROLES = ['Admin', 'Legal', 'Sales']

const PERMISSIONS_STORAGE_KEY = 'clauseflow_role_permissions_v3'
const MEMBERS_STORAGE_KEY = 'clauseflow_role_members'
const DEFAULT_ROLE = 'Sales'

export const ROLE_META = {
  Admin: {
    name: 'Admin',
    description:
      'Manages users, roles, contracts, and views every workspace page including TrustLog.',
  },
  Legal: {
    name: 'Legal',
    description:
      'Views all contracts, reviews risk, approves, executes, and renews agreements.',
  },
  Sales: {
    name: 'Sales',
    description:
      'Creates and submits their own contracts inside Vault, ClauseTree, SnapTrail, FlowGate, RenewRadar, and Contract Lens.',
  },
}

export const PERMISSION_ACTIONS = [
  { id: 'view', label: 'View contracts', description: 'Open and inspect accessible contracts' },
  { id: 'viewAll', label: 'View all contracts', description: 'See contracts created by other users' },
  { id: 'create', label: 'Create / upload', description: 'Upload or create new contract drafts' },
  { id: 'edit', label: 'Edit drafts', description: 'Update draft wording and agreement details' },
  { id: 'submit', label: 'Submit for review', description: 'Move Draft contracts to In Review' },
  { id: 'approve', label: 'Approve / Send back', description: 'Approve or return contracts in review' },
  { id: 'execute', label: 'Mark executed', description: 'Complete Approved contracts' },
  { id: 'renew', label: 'Renew', description: 'Set updated expiry dates on renewals' },
  { id: 'manageRoles', label: 'Manage roles', description: 'Access RoleKey, invite members, and manage permissions' },
]

export const DEFAULT_ROLE_PERMISSIONS = {
  Admin: {
    view: true,
    viewAll: true,
    create: true,
    edit: true,
    submit: true,
    approve: true,
    execute: true,
    renew: true,
    manageRoles: true,
  },
  Legal: {
    view: true,
    viewAll: true,
    create: true,
    edit: true,
    submit: false,
    approve: true,
    execute: true,
    renew: true,
    manageRoles: false,
  },
  Sales: {
    view: true,
    viewAll: false,
    create: true,
    edit: true,
    submit: true,
    approve: false,
    execute: false,
    renew: false,
    manageRoles: false,
  },
}

const LOCKED_PERMISSIONS = {
  Admin: {
    view: true,
    viewAll: true,
    manageRoles: true,
  },
  Legal: {
    view: true,
    viewAll: true,
    manageRoles: true,
  },
  Sales: {
    view: true,
    viewAll: true,
    approve: true,
    execute: true,
    renew: true,
    manageRoles: true,
  },
}

const ALL_FEATURE_ROUTES = [
  '/features/clausevault',
  '/features/hierarchy-tree',
  '/features/version-snapshots',
  '/features/flowgate',
  '/features/renewradar',
  '/features/role-based-access',
  '/features/risklens',
  '/features/ruleguard',
  '/features/plainspeak',
  '/features/askclause',
  '/features/redline-diff',
  '/features/e-signature',
  '/features/crm-erp-sync',
  '/features/rest-api-webhooks',
  '/features/pulsescore',
  '/features/portfolio-analytics',
  '/features/audit-trail',
]

// Single source of truth for route access by role in Real Mode
export const ROLE_ALLOWED_ROUTES = {
  Admin: new Set(['/dashboard/admin', ...ALL_FEATURE_ROUTES]),
  Legal: new Set([
    '/dashboard/legal',
    '/features/clausevault',
    '/features/hierarchy-tree',
    '/features/version-snapshots',
    '/features/flowgate',
    '/features/renewradar',
    '/features/risklens',
    '/features/ruleguard',
    '/features/plainspeak',
    '/features/askclause',
    '/features/redline-diff',
    '/features/e-signature',
    '/features/pulsescore',
    '/features/portfolio-analytics',
    '/features/audit-trail',
  ]),
  Sales: new Set([
    '/dashboard/sales',
    '/features/clausevault',
    '/features/hierarchy-tree',
    '/features/version-snapshots',
    '/features/flowgate',
    '/features/renewradar',
    '/features/risklens',
    '/features/ruleguard',
    '/features/plainspeak',
    '/features/askclause',
    '/features/redline-diff',
  ]),
}

const DEFAULT_MEMBERS = [
  {
    id: 'm-admin',
    name: 'Priya Nair',
    email: 'admin@demo.clauseflow',
    role: 'Admin',
  },
  {
    id: 'm-legal',
    name: 'Ananya Rao',
    email: 'legal@demo.clauseflow',
    role: 'Legal',
  },
  {
    id: 'm-sales',
    name: 'Rohan Mehta',
    email: 'sales@demo.clauseflow',
    role: 'Sales',
  },
]

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function isActionLocked(role, actionId) {
  const normalized = normalizeRole(role)
  return Boolean(LOCKED_PERMISSIONS?.[normalized]?.[actionId])
}

function clonePermissions(source) {
  const result = {}
  for (const role of ROLES) {
    result[role] = {}
    for (const action of PERMISSION_ACTIONS) {
      const def = Boolean(DEFAULT_ROLE_PERMISSIONS[role][action.id])
      if (isActionLocked(role, action.id)) {
        result[role][action.id] = def
      } else {
        result[role][action.id] = Boolean(source?.[role]?.[action.id] ?? def)
      }
    }
  }
  return result
}

function readStoredPermissions() {
  try {
    const raw = localStorage.getItem(PERMISSIONS_STORAGE_KEY)
    if (!raw) return clonePermissions(DEFAULT_ROLE_PERMISSIONS)
    const parsed = JSON.parse(raw)
    return clonePermissions(parsed)
  } catch {
    return clonePermissions(DEFAULT_ROLE_PERMISSIONS)
  }
}

function writeStoredPermissions(matrix) {
  try {
    localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(clonePermissions(matrix)))
  } catch {
    // Ignore storage quota errors
  }
}

function readStoredRole() {
  try {
    const user = getCurrentUser()
    if (user?.role && ROLES.includes(user.role)) {
      return user.role
    }
    return DEFAULT_ROLE
  } catch {
    return DEFAULT_ROLE
  }
}

function readStoredMembers() {
  try {
    const raw = localStorage.getItem(MEMBERS_STORAGE_KEY)
    if (!raw) return DEFAULT_MEMBERS.map((member) => ({ ...member }))
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_MEMBERS.map((member) => ({ ...member }))
    }
    return parsed.map((member) => ({
      id: member.id,
      name: member.name,
      email: member.email,
      role: ROLES.includes(member.role) ? member.role : 'Sales',
    }))
  } catch {
    return DEFAULT_MEMBERS.map((member) => ({ ...member }))
  }
}

function writeStoredMembers(members) {
  try {
    localStorage.setItem(MEMBERS_STORAGE_KEY, JSON.stringify(members))
  } catch {
    // Ignore storage quota errors
  }
}

// Synchronous permission check reading the single strict matrix
export function can(role, action) {
  const normalized = normalizeRole(role)
  if (!ROLES.includes(normalized)) return false
  if (isActionLocked(normalized, action)) {
    return Boolean(DEFAULT_ROLE_PERMISSIONS?.[normalized]?.[action])
  }
  const matrix = readStoredPermissions()
  return Boolean(matrix?.[normalized]?.[action])
}

// Route-level access guard used by App.jsx, WorkspaceLayout sidebar, and Dashboard quick links
export function canAccessRoute(role, pathname) {
  if (!role) return false
  const normalized = normalizeRole(role)
  if (!ROLES.includes(normalized)) return false
  if (pathname === '/dashboard') return true

  // RoleKey is strictly Admin-only in both Demo Mode and Real Mode
  if (pathname === '/features/role-based-access') {
    return String(role).trim().toUpperCase() === 'ADMIN'
  }

  // In Demo Mode, expose all other core simulation pages so the full walkthrough works seamlessly
  if (isDemoSession() && pathname.startsWith('/features/')) {
    return ALL_FEATURE_ROUTES.includes(pathname)
  }

  const allowed = ROLE_ALLOWED_ROUTES[normalized]
  return Boolean(allowed && allowed.has(pathname))
}

export function canSeeAllContracts(role) {
  return can(role, 'viewAll')
}

export function getRolesWithAction(action) {
  return ROLES.filter((role) => can(role, action))
}

export function getActiveDemoRole() {
  return readStoredRole()
}

export async function getDemoRole() {
  await delay(30)
  return readStoredRole()
}

export async function setDemoRole(role) {
  await delay(30)
  return readStoredRole() || role
}

async function fetchAdminJson(path, options = {}) {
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
      // Ignore parse error
    }
    if (response.status === 403) {
      throw new Error(message || 'Access denied (403). Admins only.')
    }
    if (response.status === 404 && message === `Request failed (404).`) {
      throw new Error(
        `Request failed (404) for ${path}. Make sure the Spring Boot backend has been restarted with the latest endpoints.`
      )
    }
    throw new Error(message)
  }

  return response.json()
}

export async function getPermissionsMatrix() {
  if (isDemoSession()) {
    await delay(60)
    return readStoredPermissions()
  }
  const serverMatrix = await fetchAdminJson('/api/admin/permissions', { method: 'GET' })
  const normalized = clonePermissions(serverMatrix)
  writeStoredPermissions(normalized)
  return normalized
}

export async function setRolePermission(role, action, enabled) {
  const actorRole = readStoredRole()
  if (!can(actorRole, 'manageRoles')) {
    throw new Error('Requires Admin role to manage permissions.')
  }
  if (!ROLES.includes(role)) {
    throw new Error('Invalid role.')
  }
  if (isActionLocked(role, action)) {
    throw new Error('This permission is locked by workspace policy.')
  }

  if (isDemoSession()) {
    await delay(50)
    const matrix = readStoredPermissions()
    matrix[role][action] = Boolean(enabled)
    writeStoredPermissions(matrix)
    return clonePermissions(matrix)
  }

  const serverMatrix = await fetchAdminJson('/api/admin/permissions', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role, action, enabled: Boolean(enabled) }),
  })
  const normalized = clonePermissions(serverMatrix)
  writeStoredPermissions(normalized)
  return normalized
}

export async function resetPermissionsToDefault() {
  const actorRole = readStoredRole()
  if (!can(actorRole, 'manageRoles')) {
    throw new Error('Requires Admin role to manage permissions.')
  }

  if (isDemoSession()) {
    await delay(60)
    const fresh = clonePermissions(DEFAULT_ROLE_PERMISSIONS)
    writeStoredPermissions(fresh)
    return fresh
  }

  const serverMatrix = await fetchAdminJson('/api/admin/permissions/reset', {
    method: 'POST',
  })
  const normalized = clonePermissions(serverMatrix)
  writeStoredPermissions(normalized)
  return normalized
}

export async function getMembers() {
  if (isDemoSession()) {
    await delay(60)
    return readStoredMembers()
  }
  const users = await fetchAdminJson('/api/admin/users', { method: 'GET' })
  return Array.isArray(users)
    ? users.map((u) => ({
        id: String(u.id),
        name: u.name,
        email: u.email,
        role: normalizeRole(u.role),
        active: Boolean(u.active),
      }))
    : []
}

export async function inviteMember({ name, email, role }) {
  const actorRole = readStoredRole()
  if (!can(actorRole, 'manageRoles')) {
    throw new Error('Requires Admin role to invite members.')
  }
  const cleanName = (name || '').trim()
  const cleanEmail = (email || '').trim().toLowerCase()
  if (!cleanName) throw new Error('Full name is required.')
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Enter a valid email address.')
  }
  if (!ROLES.includes(role)) throw new Error('Select a valid role.')

  if (isDemoSession()) {
    await delay(100)
    const members = readStoredMembers()
    if (members.some((m) => m.email.toLowerCase() === cleanEmail)) {
      throw new Error('A member with that email already exists.')
    }

    const created = {
      id: `m-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      role,
    }
    const next = [...members, created]
    writeStoredMembers(next)
    return { member: created, members: next }
  }

  const createdUser = await fetchAdminJson('/api/admin/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: cleanName,
      email: cleanEmail,
      role: role.toUpperCase(),
    }),
  })
  const members = await getMembers()
  return {
    member: {
      id: String(createdUser.id),
      name: createdUser.name,
      email: createdUser.email,
      role: normalizeRole(createdUser.role),
    },
    members,
  }
}
