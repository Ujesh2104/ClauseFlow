import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Briefcase,
  ChevronDown,
  Lock,
  Mail,
  RotateCcw,
  Scale,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import {
  PERMISSION_ACTIONS,
  ROLES,
  ROLE_META,
  can,
  getDemoRole,
  getMembers,
  getPermissionsMatrix,
  inviteMember,
  isActionLocked,
  resetPermissionsToDefault,
  setDemoRole,
  setRolePermission,
} from '../services/roles'
import { useAuth } from '../context/AuthContext'
import { isDemoSession } from '../services/auth'
import AccessDeniedPage from './AccessDeniedPage'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

const ROLE_ICONS = {
  Admin: Shield,
  Legal: Scale,
  Sales: Briefcase,
}

function DrawnTick({ className = '', reduced = false }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <motion.path
        d="M3.2 8.4L6.4 11.6L12.8 4.8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={reduced ? { duration: 0 } : { duration: 0.35, ease: EASE_LUXURY }}
      />
    </svg>
  )
}

function PermissionToggle({ enabled, locked, disabled, label, onClick, reduced }) {
  const isBlocked = locked || disabled
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      disabled={isBlocked}
      onClick={onClick}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B001C] focus-visible:ring-offset-2 ${
        enabled
          ? locked
            ? 'border-[#8B001C]/60 bg-[#8B001C]/75'
            : 'border-[#8B001C] bg-[#8B001C]'
          : 'border-neutral-300 bg-neutral-200'
      } ${isBlocked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
    >
      <motion.span
        layout={!reduced}
        transition={LUXURY_SPRING}
        className={`flex items-center justify-center rounded-full bg-white shadow-sm ${
          enabled ? 'ml-auto text-[#8B001C]' : 'mr-auto text-neutral-400'
        }`}
        style={{ width: 18, height: 18 }}
      >
        {enabled && <DrawnTick className="h-3 w-3" reduced={reduced} />}
      </motion.span>
    </button>
  )
}

export default function RoleKeyPage() {
  const prefersReducedMotion = useReducedMotion()
  const { user } = useAuth()
  const isAdminUser = user?.role?.toUpperCase() === 'ADMIN'
  const demoMode = isDemoSession()

  const [demoRole, setDemoRoleState] = useState('Admin')
  const [selectedRole, setSelectedRole] = useState('Admin')
  const [matrix, setMatrix] = useState(null)
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busyKey, setBusyKey] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Sales')
  const [inviteError, setInviteError] = useState('')
  const [inviteBusy, setInviteBusy] = useState(false)

  const loadData = useCallback(() => {
    if (!isAdminUser) {
      setLoading(false)
      return Promise.resolve()
    }
    setLoading(true)
    setLoadError('')
    return Promise.allSettled([getDemoRole(), getPermissionsMatrix(), getMembers()])
      .then(([roleResult, matrixResult, membersResult]) => {
        if (roleResult.status === 'fulfilled') {
          setDemoRoleState(roleResult.value)
        }
        if (membersResult.status === 'fulfilled') {
          setMembers(Array.isArray(membersResult.value) ? membersResult.value : [])
        }
        if (matrixResult.status === 'fulfilled') {
          setMatrix(matrixResult.value)
        }

        const errors = []
        if (matrixResult.status === 'rejected') {
          errors.push(matrixResult.reason?.message || 'Could not load role permissions.')
        }
        if (membersResult.status === 'rejected') {
          errors.push(membersResult.reason?.message || 'Could not load workspace members.')
        }
        if (errors.length > 0) {
          setLoadError(errors.join(' '))
        }
      })
      .finally(() => {
        setLoading(false)
      })
  }, [isAdminUser])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (!inviteOpen) return
    const handleEsc = (event) => {
      if (event.key === 'Escape' && !inviteBusy) {
        setInviteOpen(false)
        setInviteError('')
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [inviteOpen, inviteBusy])

  const isAdmin = isAdminUser && can(demoRole, 'manageRoles')

  const memberCounts = useMemo(() => {
    const counts = { Admin: 0, Legal: 0, Sales: 0 }
    for (const member of members) {
      if (counts[member.role] !== undefined) counts[member.role] += 1
    }
    return counts
  }, [members])

  const selectedMembers = useMemo(
    () => members.filter((member) => member.role === selectedRole),
    [members, selectedRole]
  )

  const selectedCapabilities = useMemo(() => {
    const rolePerms = matrix?.[selectedRole] || {}
    const canDo = []
    const cannotDo = []
    for (const action of PERMISSION_ACTIONS) {
      if (rolePerms[action.id]) canDo.push(action)
      else cannotDo.push(action)
    }
    return { canDo, cannotDo }
  }, [matrix, selectedRole])

  const handleDemoRoleChange = async (event) => {
    const next = event.target.value
    setDemoRoleState(next)
    setActionError('')
    await setDemoRole(next)
  }

  const handleTogglePermission = async (role, actionId) => {
    if (!isAdmin || isActionLocked(role, actionId) || !matrix) return
    const nextVal = !matrix[role][actionId]
    const key = `${role}:${actionId}`
    setBusyKey(key)
    setActionError('')
    setNotice('')
    try {
      const updated = await setRolePermission(role, actionId, nextVal)
      setMatrix(updated)
      const actionLabel =
        PERMISSION_ACTIONS.find((a) => a.id === actionId)?.label || actionId
      setNotice(`${role}: "${actionLabel}" ${nextVal ? 'enabled' : 'disabled'}.`)
    } catch (err) {
      setActionError(err?.message || 'Could not update permission.')
    } finally {
      setBusyKey('')
    }
  }

  const handleReset = async () => {
    if (!isAdmin) return
    setBusyKey('reset')
    setActionError('')
    setNotice('')
    try {
      const fresh = await resetPermissionsToDefault()
      setMatrix(fresh)
      setNotice('Permissions reset to default.')
    } catch (err) {
      setActionError(err?.message || 'Could not reset permissions.')
    } finally {
      setBusyKey('')
    }
  }

  const handleOpenInvite = () => {
    setInviteName('')
    setInviteEmail('')
    setInviteRole(selectedRole)
    setInviteError('')
    setInviteOpen(true)
  }

  const handleSubmitInvite = async (event) => {
    event.preventDefault()
    setInviteBusy(true)
    setInviteError('')
    try {
      const result = await inviteMember({
        name: inviteName,
        email: inviteEmail,
        role: inviteRole,
      })
      setMembers(result.members)
      setSelectedRole(inviteRole)
      setInviteOpen(false)
      setNotice(`Added ${result.member.name} as ${result.member.role}.`)
    } catch (err) {
      setInviteError(err?.message || 'Could not invite member.')
    } finally {
      setInviteBusy(false)
    }
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  if (!isAdminUser) {
    return <AccessDeniedPage role={user?.role || 'Sales'} adminOnly />
  }

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Flow
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            RoleKey
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Decide who can view, edit and approve.
          </p>
        </motion.div>

        <motion.div
          variants={entranceItem}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413]">
            Role: <span className="ml-1 text-[#8B001C]">{demoRole}</span>
          </span>

          <motion.button
            type="button"
            disabled={!isAdmin}
            onClick={handleOpenInvite}
            {...(isAdmin ? buttonMotion : {})}
            title={isAdmin ? 'Invite a demo member' : 'Only Admin can invite members'}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(139,0,28,0.55)] transition-colors duration-200 hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 ${
              isAdmin ? MAROON_GLOW_HOVER : ''
            }`}
          >
            <UserPlus size={15} strokeWidth={2.1} />
            <span>Invite member</span>
          </motion.button>
        </motion.div>
      </div>

      {/* Subtle Demo Mode Note — hidden when connected to real backend */}
      {demoMode && (
        <motion.div
          variants={entranceItem}
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-2.5"
        >
          <p className="inline-flex items-center gap-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
            <Lock size={13} strokeWidth={2} className="text-[#8B001C]" />
            <span>Workspace preview · Role and permission settings ready for review</span>
          </p>
        </motion.div>
      )}

      {/* Inline Toast Notice */}
      <AnimatePresence>
        {(notice || actionError) && (
          <motion.div
            role={actionError ? 'alert' : 'status'}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE_LUXURY }}
            className={`mt-4 flex items-center justify-between gap-3 rounded-2xl border px-5 py-3 text-sm ${
              actionError
                ? 'border-[#8B001C]/30 bg-[#8B001C]/10 text-[#8B001C]'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <span className="font-['Plus_Jakarta_Sans',sans-serif] font-medium">
              {actionError || notice}
            </span>
            <button
              type="button"
              onClick={() => {
                setNotice('')
                setActionError('')
              }}
              aria-label="Dismiss notification"
              className="transition-opacity hover:opacity-70"
            >
              <X size={15} strokeWidth={2} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3 Role Cards — Float + Count-Up + Sliding layoutId Highlight */}
      <motion.div
        variants={entranceItem}
        className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-3"
      >
        {ROLES.map((roleName, idx) => {
          const Icon = ROLE_ICONS[roleName] || Shield
          const isSelected = selectedRole === roleName
          const count = memberCounts[roleName] ?? 0
          return (
            <motion.div key={roleName} {...getCardFloatProps(idx, prefersReducedMotion)}>
              <motion.button
                type="button"
                onClick={() => setSelectedRole(roleName)}
                aria-pressed={isSelected}
                {...getCardTiltProps(idx, prefersReducedMotion)}
                className={`group relative w-full rounded-2xl border p-5 text-left shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)] transition-colors duration-300 ${
                  isSelected
                    ? 'border-[#8B001C] text-white'
                    : 'border-neutral-200 bg-neutral-50/85 text-[#0A0A0A] hover:border-[#8B001C]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="rolekey-active-card"
                    transition={LUXURY_SPRING}
                    className="pointer-events-none absolute inset-0 rounded-2xl bg-[#8B001C] shadow-[0_14px_30px_-12px_rgba(139,0,28,0.55)]"
                  />
                )}

                <div className="relative z-10 flex items-start justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-300 ${
                      isSelected
                        ? 'bg-white/15 text-white'
                        : 'bg-white text-[#8B001C] shadow-sm'
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.9} />
                  </span>
                  <span
                    className={`font-['Instrument_Serif',serif] text-4xl leading-none font-normal tabular-nums ${
                      isSelected ? 'text-white' : 'text-[#0A0A0A]'
                    }`}
                  >
                    {loading ? '—' : <CountUpNumber value={count} reduced={prefersReducedMotion} />}
                  </span>
                </div>

                <p className="relative z-10 mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">
                  {roleName}
                </p>
                <p
                  className={`relative z-10 mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
                    isSelected ? 'text-white/80' : 'text-[#5C5B57]'
                  }`}
                >
                  {count} {count === 1 ? 'member' : 'members'}
                  {roleName === 'Admin' ? ' · Policy locked' : ''}
                </p>
              </motion.button>
            </motion.div>
          )
        })}
      </motion.div>

      {/* Main Content */}
      {loading ? (
        <div className="mt-8 flex min-h-[360px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading role permissions...
        </div>
      ) : loadError || !matrix ? (
        <div className="mt-8 flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B001C]/10 text-[#8B001C]">
            <AlertCircle size={20} strokeWidth={1.8} />
          </span>
          <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError || 'Permissions unavailable.'}
          </p>
          <motion.button
            type="button"
            onClick={loadData}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white hover:bg-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Scrollable Permission Matrix Table */}
          <section
            aria-label="Permission matrix"
            className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] xl:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                  Permission matrix
                </h2>
                <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                  Restricted permissions are locked by workspace policy. Changes apply across routes, buttons, and services.
                </p>
              </div>

              <motion.button
                type="button"
                disabled={!isAdmin || busyKey === 'reset'}
                onClick={handleReset}
                {...(isAdmin ? buttonMotion : {})}
                className={`inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413] transition-colors hover:border-[#8B001C] hover:text-[#8B001C] disabled:cursor-not-allowed disabled:opacity-45 ${
                  isAdmin ? MAROON_GLOW_HOVER : ''
                }`}
              >
                <RotateCcw size={13} strokeWidth={2} />
                <span>Reset to default</span>
              </motion.button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/70 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C5B57]">
                    <th className="px-5 py-3.5 sm:px-6">Permission</th>
                    {ROLES.map((roleName) => (
                      <th
                        key={roleName}
                        className={`px-4 py-3.5 text-center ${
                          selectedRole === roleName ? 'text-[#8B001C]' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedRole(roleName)}
                          className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#8B001C]"
                        >
                          <span>{roleName}</span>
                          {roleName === 'Admin' && (
                            <Lock size={11} strokeWidth={2.2} className="text-[#8B001C]" />
                          )}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {PERMISSION_ACTIONS.map((action) => (
                    <tr
                      key={action.id}
                      className="transition-colors duration-150 hover:bg-neutral-50/80"
                    >
                      <td className="px-5 py-4 sm:px-6">
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A]">
                          {action.label}
                        </p>
                        <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-[#5C5B57]">
                          {action.description}
                        </p>
                      </td>
                      {ROLES.map((roleName) => {
                        const enabled = Boolean(matrix[roleName]?.[action.id])
                        const locked = isActionLocked(roleName, action.id)
                        const disabled = !isAdmin || busyKey === `${roleName}:${action.id}`
                        return (
                          <td key={`${roleName}-${action.id}`} className="px-4 py-4 text-center">
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <PermissionToggle
                                enabled={enabled}
                                locked={locked}
                                disabled={disabled}
                                label={`${roleName} ${action.label}${locked ? ' (locked)' : ''}`}
                                onClick={() => handleTogglePermission(roleName, action.id)}
                                reduced={prefersReducedMotion}
                              />
                              {locked && (
                                <Lock
                                  size={11}
                                  strokeWidth={2}
                                  className="shrink-0 text-neutral-400"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Right: Solid Black Selected Role Panel */}
          <aside
            aria-label="Selected role details"
            className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:p-7 xl:col-span-5"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={selectedRole}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: EASE_LUXURY }}
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-5">
                  <div>
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
                      Role profile
                    </p>
                    <h2 className="mt-1 font-['Instrument_Serif',serif] text-4xl leading-none font-normal text-white">
                      {selectedRole}
                    </h2>
                  </div>
                  {selectedRole === 'Admin' && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-white/80">
                      <Lock size={12} strokeWidth={2} />
                      Locked
                    </span>
                  )}
                </div>

                <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/70">
                  {ROLE_META[selectedRole]?.description}
                </p>

                {/* Members List */}
                <div className="mt-6 border-t border-white/10 pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="inline-flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/50">
                      <Users size={13} strokeWidth={1.9} />
                      Members
                    </h3>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/45 tabular-nums">
                      {selectedMembers.length}
                    </span>
                  </div>

                  <ul className="mt-3 space-y-2.5">
                    {selectedMembers.length === 0 ? (
                      <li className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
                        No members assigned to this role yet.
                      </li>
                    ) : (
                      selectedMembers.map((member) => (
                        <li
                          key={member.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white">
                              {member.name}
                            </p>
                            <p className="flex items-center gap-1 truncate font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/55">
                              <Mail size={10.5} strokeWidth={2} className="shrink-0" />
                              <span className="truncate">{member.email}</span>
                            </p>
                          </div>
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#8B001C] font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                            {member.name.charAt(0).toUpperCase()}
                          </span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>

                {/* Can Do */}
                <div className="mt-6 border-t border-white/10 pt-5">
                  <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-emerald-300/85">
                    Can do
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {selectedCapabilities.canDo.length === 0 ? (
                      <li className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
                        No permissions enabled.
                      </li>
                    ) : (
                      selectedCapabilities.canDo.map((action) => (
                        <li
                          key={action.id}
                          className="flex items-center gap-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/90"
                        >
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                            <DrawnTick className="h-3 w-3" reduced={prefersReducedMotion} />
                          </span>
                          <span>{action.label}</span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>

                {/* Cannot Do */}
                <div className="mt-5 border-t border-white/10 pt-5">
                  <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/45">
                    Cannot do
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {selectedCapabilities.cannotDo.length === 0 ? (
                      <li className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
                        None — full access granted.
                      </li>
                    ) : (
                      selectedCapabilities.cannotDo.map((action) => (
                        <li
                          key={action.id}
                          className="flex items-center gap-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55"
                        >
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/45">
                            <X size={11} strokeWidth={2.3} />
                          </span>
                          <span>{action.label}</span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </motion.div>
            </AnimatePresence>
          </aside>
        </motion.div>
      )}

      {/* Invite Member Modal (never stores passwords) */}
      <AnimatePresence>
        {inviteOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rolekey-invite-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_LUXURY }}
              onClick={() => {
                if (!inviteBusy) setInviteOpen(false)
              }}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={handleSubmitInvite}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.24, ease: EASE_LUXURY }}
              className="relative z-10 w-full max-w-md rounded-[28px] bg-white p-6 text-[#0A0A0A] shadow-2xl sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="rolekey-invite-title"
                    className="font-['Instrument_Serif',serif] text-3xl font-normal text-[#0A0A0A]"
                  >
                    Invite member
                  </h3>
                  <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    Creates a workspace account with the selected role.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  aria-label="Close invite modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="invite-name"
                    className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5B57]"
                  >
                    Full name
                  </label>
                  <input
                    id="invite-name"
                    type="text"
                    required
                    value={inviteName}
                    onChange={(event) => {
                      setInviteName(event.target.value)
                      if (inviteError) setInviteError('')
                    }}
                    placeholder="e.g. Kabir Sharma"
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#8B001C] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="invite-email"
                    className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5B57]"
                  >
                    Work email
                  </label>
                  <input
                    id="invite-email"
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(event) => {
                      setInviteEmail(event.target.value)
                      if (inviteError) setInviteError('')
                    }}
                    placeholder="kabir@company.com"
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#8B001C] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="invite-role"
                    className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5B57]"
                  >
                    Role
                  </label>
                  <div className="relative mt-1.5">
                    <select
                      id="invite-role"
                      value={inviteRole}
                      onChange={(event) => setInviteRole(event.target.value)}
                      className="w-full appearance-none rounded-xl border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A] outline-none focus:border-[#8B001C] focus:bg-white"
                    >
                      {ROLES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={15}
                      strokeWidth={2}
                      className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-neutral-500"
                    />
                  </div>
                </div>
              </div>

              {inviteError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-[#8B001C]/30 bg-[#8B001C]/10 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]"
                >
                  {inviteError}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <motion.button
                  type="button"
                  disabled={inviteBusy}
                  onClick={() => setInviteOpen(false)}
                  {...buttonMotion}
                  className="rounded-full border border-neutral-200 px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] hover:border-[#0A0A0A] disabled:opacity-50"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="submit"
                  disabled={inviteBusy}
                  {...buttonMotion}
                  className={`rounded-full bg-[#8B001C] px-6 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#0A0A0A] disabled:opacity-50 ${MAROON_GLOW_HOVER}`}
                >
                  {inviteBusy ? 'Adding...' : 'Add member'}
                </motion.button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
