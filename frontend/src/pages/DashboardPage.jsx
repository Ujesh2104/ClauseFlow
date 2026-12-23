import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, GitCompareArrows, Settings } from 'lucide-react'
import { getCurrentUser, logout } from '../services/auth'
import { computeContractStats, getContracts } from '../services/contracts'
import Sidebar from '../components/dashboard/Sidebar'
import DashboardHeader from '../components/dashboard/DashboardHeader'
import KpiCards from '../components/dashboard/KpiCards'
import ContractsTable from '../components/dashboard/ContractsTable'
import ContractDrawer from '../components/dashboard/ContractDrawer'
import UploadModal from '../components/dashboard/UploadModal'
import ComingSoonPanel from '../components/dashboard/ComingSoonPanel'

const COMING_SOON_COPY = {
  redlines: {
    title: 'AI Redlines',
    description:
      'Side-by-side clause comparison, playbook deviation scoring, and one-click redline acceptance are coming soon.',
    icon: GitCompareArrows,
  },
  radar: {
    title: 'Risk Radar',
    description:
      'Automated 30-day renewal monitoring, liability cap heatmaps, and indemnity exposure alerts are coming soon.',
    icon: AlertTriangle,
  },
  settings: {
    title: 'Settings',
    description:
      'Workspace permissions, RBAC role mappings, SSO integration, and notification preferences are coming soon.',
    icon: Settings,
  },
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const [user] = useState(() => getCurrentUser())
  const [activeTab, setActiveTab] = useState('overview')
  const [contracts, setContracts] = useState([])
  const [loadingContracts, setLoadingContracts] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [selectedContract, setSelectedContract] = useState(null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    let active = true
    setLoadingContracts(true)
    getContracts()
      .then((data) => {
        if (active) setContracts(data)
      })
      .finally(() => {
        if (active) setLoadingContracts(false)
      })
    return () => {
      active = false
    }
  }, [])

  const stats = useMemo(() => computeContractStats(contracts), [contracts])

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return contracts.filter((contract) => {
      const matchesSearch =
        !q ||
        contract.name.toLowerCase().includes(q) ||
        contract.counterparty.toLowerCase().includes(q)
      const matchesStatus =
        activeTab !== 'contracts' ||
        statusFilter === 'All' ||
        contract.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [contracts, searchQuery, statusFilter, activeTab])

  const recentContracts = useMemo(() => filteredContracts.slice(0, 6), [filteredContracts])

  const handleSignOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#0A0A0A] text-white">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab)
          if (tab !== 'contracts') setStatusFilter('All')
        }}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          user={user}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenUpload={() => setUploadOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-8">
          {activeTab === 'overview' && (
            <>
              <KpiCards stats={stats} />
              <ContractsTable
                contracts={searchQuery.trim() ? filteredContracts : recentContracts}
                title="Recent Agreements"
                subtitle="Click any row or press Enter to inspect details"
                onSelectContract={setSelectedContract}
                loading={loadingContracts}
              />
            </>
          )}

          {activeTab === 'contracts' && (
            <ContractsTable
              contracts={filteredContracts}
              title="All Contracts"
              subtitle={`${filteredContracts.length} agreement${filteredContracts.length === 1 ? '' : 's'} shown`}
              showStatusFilter
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onSelectContract={setSelectedContract}
              loading={loadingContracts}
            />
          )}

          {COMING_SOON_COPY[activeTab] && (
            <ComingSoonPanel {...COMING_SOON_COPY[activeTab]} />
          )}
        </main>
      </div>

      {/* Right-Side Contract Preview Drawer */}
      <ContractDrawer
        contract={selectedContract}
        onClose={() => setSelectedContract(null)}
      />

      {/* Demo Upload Contract Modal */}
      <UploadModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} />
    </div>
  )
}
