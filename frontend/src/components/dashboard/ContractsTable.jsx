import { SearchX } from 'lucide-react'

const STATUS_OPTIONS = ['All', 'Draft', 'In Review', 'Approved', 'Rejected', 'Signed']

export function StatusBadge({ status }) {
  const styles = {
    Draft: 'border-white/15 bg-white/[0.06] text-white/75',
    'In Review': 'border-amber-400/35 bg-amber-400/10 text-amber-200',
    Approved: 'border-sky-400/35 bg-sky-400/10 text-sky-200',
    Rejected: 'border-rose-400/35 bg-rose-400/10 text-rose-200',
    Signed: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-200',
  }

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium ${
        styles[status] || styles.Draft
      }`}
    >
      {status}
    </span>
  )
}

export function getRiskColor(score) {
  if (score >= 70) return 'text-[#F87171]'
  if (score >= 40) return 'text-amber-300'
  return 'text-emerald-300'
}

export default function ContractsTable({
  contracts,
  title = 'Recent Agreements',
  subtitle,
  showStatusFilter = false,
  statusFilter = 'All',
  onStatusFilterChange,
  onSelectContract,
  loading = false,
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141416]">
      {/* Table Header & Optional Status Filter Pills */}
      <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal tracking-[-0.015em] text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
              {subtitle}
            </p>
          )}
        </div>

        {showStatusFilter && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by status">
            {STATUS_OPTIONS.map((option) => {
              const active = statusFilter === option
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => onStatusFilterChange?.(option)}
                  className={`rounded-full border px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium transition-colors duration-200 ${
                    active
                      ? 'border-[#8B001C] bg-[#8B001C] text-white'
                      : 'border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {option}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Horizontally Scrollable Table Container */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="px-6 py-14 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/50">
            Loading agreements...
          </div>
        ) : contracts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/45">
              <SearchX size={20} strokeWidth={1.7} />
            </span>
            <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white">
              No matching contracts found
            </p>
            <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
              Try a different search keyword or status filter.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/[0.08] font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                <th className="px-5 py-3.5 sm:px-6">Name</th>
                <th className="px-4 py-3.5">Counterparty</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Risk Score</th>
                <th className="px-5 py-3.5 text-right sm:px-6">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {contracts.map((contract) => (
                <tr
                  key={contract.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`Inspect ${contract.name}`}
                  onClick={() => onSelectContract(contract)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      onSelectContract(contract)
                    }
                  }}
                  className="cursor-pointer transition-colors duration-150 hover:bg-white/[0.04] focus:bg-white/[0.05] focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#8B001C]"
                >
                  <td className="px-5 py-4 sm:px-6">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white">
                      {contract.name}
                    </p>
                    <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/40">
                      {contract.type} · {contract.value}
                    </p>
                  </td>
                  <td className="px-4 py-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/70">
                    {contract.counterparty}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={contract.status} />
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold tabular-nums ${getRiskColor(
                        contract.riskScore
                      )}`}
                    >
                      {contract.riskScore}
                    </span>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/35">
                      /100
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55 tabular-nums sm:px-6">
                    {contract.lastUpdated}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
