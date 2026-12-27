import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ShieldAlert } from 'lucide-react'
import { getDashboardPathForRole } from '../services/auth'
import { getButtonMotion, getEntranceVariants, workspaceStagger } from '../lib/workspaceMotion'

export default function AccessDeniedPage({ role = 'Sales', adminOnly = false }) {
  const prefersReducedMotion = useReducedMotion()
  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)
  const dashboardPath = getDashboardPathForRole(role)

  return (
    <motion.div
      variants={workspaceStagger}
      initial="hidden"
      animate="show"
      className="flex min-h-[55vh] flex-col items-center justify-center py-12 text-center"
    >
      <motion.div
        variants={entranceItem}
        className="w-full max-w-md rounded-3xl border border-neutral-200 bg-neutral-50/90 p-8 shadow-[0_14px_40px_-20px_rgba(0,0,0,0.12)] sm:p-10"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#880826]/10 text-[#880826]">
          <ShieldAlert size={26} strokeWidth={1.8} />
        </span>

        <span className="mt-5 inline-flex items-center rounded-full border border-[#880826]/25 bg-[#880826]/10 px-3.5 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.16em] text-[#880826]">
          {adminOnly ? 'Admins Only · RoleKey' : `Role: ${role}`}
        </span>

        <h1 className="mt-4 font-['Instrument_Serif',serif] text-[clamp(2rem,7vw,2.75rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
          {adminOnly ? 'Access Denied — Admins Only' : 'Access denied'}
        </h1>

        <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#5C5B57]">
          {adminOnly ? (
            <>
              RoleKey is restricted strictly to <span className="font-semibold text-[#0A0A0A]">Admin</span> users. Your{' '}
              <span className="font-semibold text-[#0A0A0A]">{role}</span> account cannot view or modify roles and permissions.
            </>
          ) : (
            <>
              Your <span className="font-semibold text-[#0A0A0A]">{role}</span> account does not have permission to open this page.
            </>
          )}
        </p>

        <motion.div {...buttonMotion} className="mt-7 inline-block">
          <Link
            to={dashboardPath}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#880826] px-6 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(136,8,38,0.55)] transition-colors duration-200 hover:bg-[#0A0A0A]"
          >
            <ArrowLeft size={15} strokeWidth={2} />
            <span>Back to {role} Dashboard</span>
          </Link>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
