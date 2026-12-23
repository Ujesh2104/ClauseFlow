import { Menu, Plus, Search } from 'lucide-react'

function getGreetingPrefix() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function DashboardHeader({
  user,
  searchQuery,
  onSearchChange,
  onOpenUpload,
  onOpenMobileMenu,
}) {
  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : 'there'
  const greeting = `${getGreetingPrefix()}, ${firstName}`

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0A0A0A]/90 px-4 py-4 backdrop-blur-md sm:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Left: Mobile Menu Button + Greeting */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141416] text-white/80 transition-colors hover:border-[#8B001C] hover:text-white lg:hidden"
          >
            <Menu size={18} strokeWidth={1.9} />
          </button>

          <div>
            <h1 className="font-['Instrument_Serif',serif] text-2xl leading-tight font-normal tracking-[-0.02em] text-white sm:text-3xl">
              {greeting}
            </h1>
            <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
              Here is the live snapshot of your contract workspace.
            </p>
          </div>
        </div>

        {/* Right: Search Input + "+ Upload Contract" Maroon Pill */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64 md:w-72">
            <Search
              size={15}
              strokeWidth={1.9}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-white/40"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search name or counterparty..."
              aria-label="Search contracts"
              className="w-full rounded-full border border-white/10 bg-[#141416] py-2.5 pr-4 pl-10 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white placeholder-white/35 outline-none transition-colors duration-200 focus:border-[#8B001C]"
            />
          </div>

          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#A30021]"
          >
            <Plus size={16} strokeWidth={2.2} />
            <span>Upload Contract</span>
          </button>
        </div>
      </div>
    </header>
  )
}
