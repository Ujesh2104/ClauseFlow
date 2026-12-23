// ClauseFlow — Single source of truth for demo roles, permissions matrix, and members
// Reusable across FlowGate, RenewRadar, and RoleKey.
// Persists in localStorage; async APIs make backend replacement seamless later.

import { getCurrentUser } from './auth'

export const ROLES = ['Admin', 'Legal', 'Sales']

const PERMISSIONS_STORAGE_KEY = 'clauseflow_role_permissions'
const MEMBERS_STORAGE_KEY = 'clauseflow_role_members'
const DEFAULT_ROLE = 'Sales'

export const ROLE_META = {
  Admin: {
    name: 'Admin',
    description: 'Full control over contracts, approval stages, renewals, and workspace roles.',
  },
  Legal: {
    name: 'Legal',
    description: 'Reviews, approves, executes, and renews agreements without destructive admin access.',
  },
  Sales: {
    name: 'Sales',
    description: 'Prepares drafts, updates deal terms, and submits agreements for legal review.',
  },
}

export const PERMISSION_ACTIONS = [
  { id: 'view', label: 'View', description: 'Open and inspect contracts' },
  { id: 'edit', label: 'Edit', description: 'Update drafts and agreement details' },
  { id: 'submit', label: 'Submit for review', description: 'Move Draft contracts to In Review' },
  { id: 'approve', label: 'Approve / Send back', description: 'Approve or return contracts in review' },
  { id: 'execute', label: 'Mark executed', description: 'Complete Approved contracts' },
  { id: 'renew', label: 'Renew', description: 'Set updated expiry dates on renewals' },
  { id: 'delete', label: 'Delete', description: 'Remove agreements permanently' },
  { id: 'manageRoles', label: 'Manage roles', description: 'Edit permissions and invite members' },
]

export const DEFAULT_ROLE_PERMISSIONS = {
  Admin: {
    view: true,
    edit: true,
    submit: true,
    approve: true,
    execute: true,
    renew: true,
    delete: true,
    manageRoles: true,
  },
  Legal: {
    view: true,
    edit: true,
    submit: true,
    approve: true,
    execute: true,
    renew: true,
    delete: false,
    manageRoles: false,
  },
  Sales: {
    view: true,
    edit: true,
    submit: true,
    approve: false,
    execute: false,
    renew: false,
    delete: false,
    manageRoles: false,
  },
}

const DEFAULT_MEMBERS = [
  {
    id: 'm-admin',
    name: 'Priya Nair',
    email: 'priya.nair@clauseflow.demo',
    role: 'Admin',
  },
  {
    id: 'm-legal',
    name: 'Ananya Rao',
    email: 'ananya.rao@clauseflow.demo',
    role: 'Legal',
  },
  {
    id: 'm-sales',
    name: 'Rohan Mehta',
    email: 'rohan.mehta@clauseflow.demo',
    role: 'Sales',
  },
]

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function clonePermissions(source) {
  const result = {}
  for (const role of ROLES) {
    result[role] = {}
    for (const action of PERMISSION_ACTIONS) {
      // Admin permissions are strictly locked to true
      result[role][action.id] =
        role === 'Admin'
          ? true
          : Boolean(source?.[role]?.[action.id] ?? DEFAULT_ROLE_PERMISSIONS[role][action.id])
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

// Synchronous permission check reading live persisted matrix (used by FlowGate, RenewRadar, RoleKey)
export function can(role, action) {
  if (!ROLES.includes(role)) return false
  if (role === 'Admin') return true
  const matrix = readStoredPermissions()
  return Boolean(matrix?.[role]?.[action])
}

export function getRolesWithAction(action) {
  const matrix = readStoredPermissions()
  return ROLES.filter((role) => role === 'Admin' || Boolean(matrix?.[role]?.[action]))
}

export function getActiveDemoRole() {
  return readStoredRole()
}

// Existing demo role APIs (preserved verbatim)
export async function getDemoRole() {
  await delay(30)
  return readStoredRole()
}

export async function setDemoRole(role) {
  await delay(30)
  return readStoredRole() || role
}

// Permissions matrix APIs
export async function getPermissionsMatrix() {
  await delay(60)
  return readStoredPermissions()
}

export async function setRolePermission(role, action, enabled) {
  await delay(50)
  const actorRole = readStoredRole()
  if (!can(actorRole, 'manageRoles')) {
    throw new Error('Requires Manage roles permission.')
  }
  if (role === 'Admin') {
    throw new Error('Admin permissions are locked.')
  }
  if (!ROLES.includes(role)) {
    throw new Error('Invalid role.')
  }
  const matrix = readStoredPermissions()
  matrix[role][action] = Boolean(enabled)
  writeStoredPermissions(matrix)
  return clonePermissions(matrix)
}

export async function resetPermissionsToDefault() {
  await delay(60)
  const actorRole = readStoredRole()
  if (!can(actorRole, 'manageRoles')) {
    throw new Error('Requires Manage roles permission.')
  }
  const fresh = clonePermissions(DEFAULT_ROLE_PERMISSIONS)
  writeStoredPermissions(fresh)
  return fresh
}

// Members APIs (never stores passwords)
export async function getMembers() {
  await delay(60)
  return readStoredMembers()
}

export async function inviteMember({ name, email, role }) {
  await delay(100)
  const actorRole = readStoredRole()
  if (!can(actorRole, 'manageRoles')) {
    throw new Error('Requires Manage roles permission.')
  }
  const cleanName = (name || '').trim()
  const cleanEmail = (email || '').trim().toLowerCase()
  if (!cleanName) throw new Error('Full name is required.')
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Enter a valid email address.')
  }
  if (!ROLES.includes(role)) throw new Error('Select a valid role.')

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
