import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  MoreVertical,
  Search,
  SearchX,
  Upload,
  UploadCloud,
  User,
  X,
} from 'lucide-react'
import { computeFolderCounts, createContract, getContracts } from '../services/contracts'
import { can, getActiveDemoRole } from '../services/roles'
import { isDemoSession } from '../services/auth'
import { formatDate } from '../utils/formatDate'
import AiAssistantPanel from '../components/dashboard/AiAssistantPanel'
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

const TABS = [
  { id: 'All', label: 'All' },
  { id: 'MSA', label: 'MSAs' },
  { id: 'NDA', label: 'NDAs' },
  { id: 'SOW', label: 'SOWs' },
  { id: 'Template', label: 'Templates' },
]

const FOLDERS = [
  { id: 'MSA', label: 'MSAs', subtitle: 'Master agreements & addenda' },
  { id: 'NDA', label: 'NDAs', subtitle: 'Mutual & one-way confidentiality' },
  { id: 'SOW', label: 'SOWs', subtitle: 'Statements of work & milestones' },
  { id: 'Template', label: 'Templates', subtitle: 'Approved contract templates' },
]

function isValidContractFile(file) {
  if (!file?.name) return false
  const lower = file.name.toLowerCase()
  return lower.endsWith('.pdf') || lower.endsWith('.docx') || lower.endsWith('.txt') || lower.endsWith('.md')
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function VaultStatusBadge({ status }) {
  const displayStatus = status === 'Signed' ? 'Executed' : status
  const styles = {
    Draft: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    'In Review': 'bg-amber-50 text-amber-800 border-amber-200',
    Approved: 'bg-sky-50 text-sky-800 border-sky-200',
    Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    Executed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Signed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  }

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium transition-colors duration-200 group-hover:border-white/30 group-hover:bg-white/15 group-hover:text-white ${
        styles[displayStatus] || styles.Draft
      }`}
    >
      {displayStatus}
    </span>
  )
}

export default function ClauseVaultPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const prefersReducedMotion = useReducedMotion()
  const fileInputRef = useRef(null)

  const [contracts, setContracts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('desc') // 'desc' newest first | 'asc' oldest first
  const [openMenuId, setOpenMenuId] = useState(null)
  const [previewContract, setPreviewContract] = useState(null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const [uploadFieldErrors, setUploadFieldErrors] = useState({})
  const [uploading, setUploading] = useState(false)
  const [uploadForm, setUploadForm] = useState({
    title: '',
    clientName: '',
    category: 'MSA',
    status: 'Draft',
    renewalDate: '',
    expiryDate: '',
    paymentTerms: 'Net 30',
    dealValue: '',
    content: '',
  })

  const fetchContracts = (forceRefresh = true) => {
    setLoading(true)
    setLoadError('')
    return getContracts({ force: Boolean(forceRefresh) })
      .then((data) => {
        setContracts(Array.isArray(data) ? data : [])
      })
      .catch((err) => {
        setContracts([])
        setLoadError(err?.message || 'Could not load contracts right now. Please try again.')
      })
      .finally(() => {
        setLoading(false)
      })
  }

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    getContracts({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setContracts(Array.isArray(data) ? data : [])
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        setContracts([])
        setLoadError(err?.message || 'Could not load contracts right now. Please try again.')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => {
      controller.abort()
    }
  }, [])

  // Support deep-link from ClauseTree: /features/clausevault?open=<contractId>
  useEffect(() => {
    const openId = searchParams.get('open')
    if (!openId || loading || contracts.length === 0) return
    const target = contracts.find((contract) => String(contract.id) === String(openId))
    if (target) {
      setPreviewContract(target)
    }
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('open')
    setSearchParams(nextParams, { replace: true })
  }, [searchParams, setSearchParams, loading, contracts])

  // Close row menu on outside click
  useEffect(() => {
    if (!openMenuId) return
    const handleClick = () => setOpenMenuId(null)
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [openMenuId])

  // Escape closes preview drawer, upload modal, and action menu
  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key !== 'Escape') return
      if (openMenuId) setOpenMenuId(null)
      else if (previewContract) setPreviewContract(null)
      else if (uploadOpen) handleCloseUpload()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [openMenuId, previewContract, uploadOpen])

  const folderCounts = useMemo(() => computeFolderCounts(contracts), [contracts])

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = contracts.filter((contract) => {
      const matchesTab = activeTab === 'All' || contract.category === activeTab
      const matchesSearch =
        !q ||
        contract.name.toLowerCase().includes(q) ||
        contract.counterparty.toLowerCase().includes(q)
      return matchesTab && matchesSearch
    })

    return [...list].sort((a, b) => {
      const tA = new Date(a.lastUpdated).getTime()
      const tB = new Date(b.lastUpdated).getTime()
      return sortOrder === 'desc' ? tB - tA : tA - tB
    })
  }, [contracts, activeTab, searchQuery, sortOrder])

  const parentContract = useMemo(() => {
    if (!previewContract?.parentId) return null
    return contracts.find((c) => c.id === previewContract.parentId) || null
  }, [previewContract, contracts])

  const handleCloseUpload = () => {
    setUploadOpen(false)
    setDragging(false)
    setSelectedFile(null)
    setUploadError('')
    setUploadFieldErrors({})
    setUploading(false)
    setUploadForm({
      title: '',
      clientName: '',
      category: 'MSA',
      status: 'Draft',
      renewalDate: '',
      expiryDate: '',
      paymentTerms: 'Net 30',
      dealValue: '',
      content: '',
    })
  }

  const acceptFile = async (file) => {
    setUploadError('')
    if (!file) return
    if (!isValidContractFile(file)) {
      setSelectedFile(null)
      setUploadError('Supported files: PDF, DOCX, TXT, or MD.')
      return
    }
    setSelectedFile(file)

    const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim()
    setUploadForm((prev) => ({
      ...prev,
      title: prev.title || baseName,
    }))

    const lower = file.name.toLowerCase()
    if (lower.endsWith('.txt') || lower.endsWith('.md')) {
      try {
        const text = await file.text()
        if (text && text.trim()) {
          setUploadForm((prev) => ({
            ...prev,
            content: text.trim(),
          }))
        }
      } catch {
        // Ignore file text read failure
      }
    }
  }

  const validateUploadForm = () => {
    const errors = {}
    const isValidDate = (val) => {
      if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false
      const parsed = new Date(`${val}T00:00:00`)
      return !Number.isNaN(parsed.getTime())
    }

    if (!uploadForm.title.trim()) errors.title = 'Contract Title is required.'
    if (!uploadForm.clientName.trim()) errors.clientName = 'Counterparty / Client is required.'
    if (!String(uploadForm.category || '').trim()) errors.category = 'Type is required.'
    if (!String(uploadForm.status || '').trim()) errors.status = 'Status is required.'
    if (!uploadForm.paymentTerms.trim()) errors.paymentTerms = 'Payment Terms is required.'

    const rawDeal = String(uploadForm.dealValue ?? '').trim()
    const dealNum = Number(rawDeal)
    if (!rawDeal || !Number.isFinite(dealNum) || dealNum <= 0) {
      errors.dealValue = 'Deal Value ($) must be a number greater than 0.'
    }

    if (!isValidDate(uploadForm.renewalDate)) {
      errors.renewalDate = 'Valid Renewal Date is required.'
    }
    if (!isValidDate(uploadForm.expiryDate)) {
      errors.expiryDate = 'Valid Expiry Date is required.'
    }
    if (!uploadForm.content.trim()) {
      errors.content = 'Contract Text / Clauses is required.'
    }

    setUploadFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      const labels = {
        title: 'Contract Title',
        clientName: 'Counterparty / Client',
        category: 'Type',
        status: 'Status',
        paymentTerms: 'Payment Terms',
        dealValue: 'Deal Value ($)',
        renewalDate: 'Renewal Date',
        expiryDate: 'Expiry Date',
        content: 'Contract Text / Clauses',
      }
      const missingNames = Object.keys(errors).map((key) => labels[key])
      setUploadError(`Please complete all required fields: ${missingNames.join(', ')}.`)
      return false
    }
    return true
  }

  const updateUploadField = (field, value) => {
    setUploadForm((p) => ({ ...p, [field]: value }))
    if (uploadFieldErrors[field]) {
      setUploadFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
    if (uploadError) setUploadError('')
  }

  const handleCreateContract = async (event) => {
    event.preventDefault()
    setUploadError('')
    if (!validateUploadForm()) return

    setUploading(true)
    try {
      await createContract({
        title: uploadForm.title,
        clientName: uploadForm.clientName,
        category: uploadForm.category,
        status: uploadForm.status,
        renewalDate: uploadForm.renewalDate,
        expiryDate: uploadForm.expiryDate,
        paymentTerms: uploadForm.paymentTerms,
        dealValue: uploadForm.dealValue,
        content: uploadForm.content,
      })
      handleCloseUpload()
      await fetchContracts()
    } catch (err) {
      setUploadError(err?.message || 'Could not create contract. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Top Header: Title, Search Bar, Upload File Button */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Vault
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            ClauseVault
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            All your contracts and templates in one place.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search
              size={15}
              strokeWidth={1.9}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-neutral-400"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search files or parties..."
              aria-label="Search vault files"
              className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-3.5 pr-5 pl-11 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#141413] placeholder-neutral-400 outline-none transition-colors duration-200 focus:border-[#8B001C] focus:bg-white"
            />
          </div>

          {can(getActiveDemoRole(), 'create') && (
            <motion.button
              type="button"
              onClick={() => setUploadOpen(true)}
              {...buttonMotion}
              className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(139,0,28,0.55)] transition-colors duration-200 hover:bg-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
            >
              <Upload size={15} strokeWidth={2.1} />
              <span>Upload file</span>
            </motion.button>
          )}
        </motion.div>
      </div>

      {/* Category Tabs */}
      <motion.div
        variants={entranceItem}
        role="tablist"
        aria-label="Contract categories"
        className="mt-6 flex flex-wrap items-center gap-2"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <motion.button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              className={`relative rounded-full px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors duration-200 ${
                isActive ? 'text-white' : 'text-[#5C5B57] hover:bg-neutral-100 hover:text-[#0A0A0A]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="vault-active-tab"
                  transition={LUXURY_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-full bg-[#8B001C]"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </motion.button>
          )
        })}
      </motion.div>

      {/* 4 Folder Cards — Gentle Staggered Float (y: 0 -> -10, 4s) + Hover Lift & Tilt */}
      <motion.div
        variants={entranceItem}
        className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-2 xl:grid-cols-4"
      >
        {FOLDERS.map(({ id, label, subtitle }, idx) => {
          const count = folderCounts[id] ?? 0
          const isSelected = activeTab === id
          return (
            <motion.div key={id} {...getCardFloatProps(idx, prefersReducedMotion)}>
              <motion.button
                type="button"
                onClick={() => setActiveTab((prev) => (prev === id ? 'All' : id))}
                {...getCardTiltProps(idx, prefersReducedMotion)}
                className={`group w-full rounded-2xl border p-5 text-left shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)] transition-colors duration-300 ${
                  isSelected
                    ? 'border-[#8B001C] bg-[#8B001C] text-white'
                    : 'border-neutral-200 bg-neutral-50/80 text-[#0A0A0A] hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span
                    className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-300 ${
                      isSelected
                        ? 'bg-white/15 text-white'
                        : 'bg-white text-[#8B001C] shadow-sm group-hover:bg-white/15 group-hover:text-white'
                    }`}
                  >
                    <Folder
                      size={20}
                      strokeWidth={1.8}
                      className="transition-all duration-300 group-hover:scale-75 group-hover:opacity-0"
                    />
                    <FolderOpen
                      size={21}
                      strokeWidth={1.8}
                      className="absolute scale-75 opacity-0 transition-all duration-300 group-hover:scale-110 group-hover:opacity-100 group-hover:-rotate-6"
                    />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold tabular-nums transition-colors duration-300 ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-[#141413] shadow-sm group-hover:bg-white/20 group-hover:text-white'
                    }`}
                  >
                    <CountUpNumber value={count} reduced={prefersReducedMotion} />{' '}
                    {count === 1 ? 'file' : 'files'}
                  </span>
                </div>

                <h2 className="mt-4 font-['Instrument_Serif',serif] text-2xl font-normal leading-tight">
                  {label}
                </h2>
                <p
                  className={`mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs transition-colors duration-300 ${
                    isSelected ? 'text-white/80' : 'text-[#5C5B57] group-hover:text-white/80'
                  }`}
                >
                  {subtitle}
                </p>
              </motion.button>
            </motion.div>
          )
        })}
      </motion.div>

      {/* Recent Files Table */}
      <motion.section
        variants={entranceItem}
        className="mt-8 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-[0_6px_24px_-14px_rgba(0,0,0,0.08)]"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
              Recent files
            </h2>
            <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
              {filteredContracts.length} document{filteredContracts.length === 1 ? '' : 's'} shown
            </p>
          </div>

          <motion.button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            {...buttonMotion}
            className={`inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413] transition-colors hover:border-[#8B001C] hover:text-[#8B001C] ${MAROON_GLOW_HOVER}`}
          >
            <span>Date</span>
            {sortOrder === 'desc' ? (
              <ArrowDown size={13} strokeWidth={2} />
            ) : (
              <ArrowUp size={13} strokeWidth={2} />
            )}
          </motion.button>
        </div>

        <div className="min-h-[280px] overflow-x-auto">
          {loading ? (
            <div className="px-6 py-14 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
              Loading files...
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B001C]/10 text-[#8B001C]">
                <AlertCircle size={20} strokeWidth={1.8} />
              </span>
              <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                {loadError}
              </p>
              <motion.button
                type="button"
                onClick={fetchContracts}
                {...buttonMotion}
                className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white transition-colors hover:bg-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
              >
                Retry
              </motion.button>
            </div>
          ) : filteredContracts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
                <SearchX size={20} strokeWidth={1.7} />
              </span>
              <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                {activeTab === 'Template' && !searchQuery.trim()
                  ? 'No templates yet'
                  : 'No matching files found'}
              </p>
              <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                {activeTab === 'Template' && !searchQuery.trim()
                  ? 'Approved legal templates will appear here once published.'
                  : 'Try a different keyword or category tab.'}
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C5B57]">
                  <th className="px-5 py-3.5 sm:px-6">Name</th>
                  <th className="px-4 py-3.5">Counterparty</th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                      className="inline-flex items-center gap-1 uppercase transition-colors hover:text-[#8B001C]"
                    >
                      <span>Date</span>
                      {sortOrder === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />}
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Size</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredContracts.map((contract) => {
                  const menuOpen = openMenuId === contract.id
                  return (
                    <motion.tr
                      key={contract.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.2 }}
                      tabIndex={0}
                      onClick={() => setPreviewContract(contract)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          setPreviewContract(contract)
                        }
                      }}
                      className="group cursor-pointer transition-colors duration-200 hover:bg-[#8B001C] hover:text-white focus:outline-none focus-visible:bg-[#8B001C] focus-visible:text-white"
                    >
                      <td className="px-5 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#8B001C]/10 text-[#8B001C] transition-colors duration-200 group-hover:bg-white/15 group-hover:text-white">
                            {contract.fileType === 'DOCX' ? (
                              <FileCode2 size={16} strokeWidth={1.8} />
                            ) : (
                              <FileText size={16} strokeWidth={1.8} />
                            )}
                          </span>
                          <div>
                            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A] transition-colors duration-200 group-hover:text-white">
                              {contract.name}
                            </p>
                            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-[#5C5B57] transition-colors duration-200 group-hover:text-white/75">
                              {contract.type} · {contract.fileType}
                              {contract.parentId ? ' · Linked' : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57] transition-colors duration-200 group-hover:text-white/90">
                        {contract.counterparty}
                      </td>
                      <td className="px-4 py-4 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57] tabular-nums transition-colors duration-200 group-hover:text-white/90">
                        {formatDate(contract.lastUpdated)}
                      </td>
                      <td className="px-4 py-4 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57] tabular-nums transition-colors duration-200 group-hover:text-white/90">
                        {contract.size}
                      </td>
                      <td className="px-4 py-4">
                        <VaultStatusBadge status={contract.status} />
                      </td>
                      <td className="relative px-5 py-4 text-right sm:px-6">
                        <button
                          type="button"
                          aria-label={`More actions for ${contract.name}`}
                          aria-expanded={menuOpen}
                          onClick={(event) => {
                            event.stopPropagation()
                            setOpenMenuId((prev) => (prev === contract.id ? null : contract.id))
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-black/10 group-hover:text-white group-hover:hover:bg-white/20"
                        >
                          <MoreVertical size={16} strokeWidth={2} />
                        </button>

                        {menuOpen && (
                          <div
                            onClick={(event) => event.stopPropagation()}
                            className="absolute top-12 right-5 z-20 w-44 rounded-xl border border-neutral-200 bg-white p-1.5 text-left text-[#141413] shadow-xl sm:right-6"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                setPreviewContract(contract)
                              }}
                              className="flex w-full rounded-lg px-3 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium transition-colors hover:bg-[#8B001C] hover:text-white"
                            >
                              Preview details
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                setPreviewContract(contract)
                              }}
                              className="flex w-full rounded-lg px-3 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
                            >
                              Version history (Soon)
                            </button>
                          </div>
                        )}
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </motion.section>

      {/* File Preview Drawer */}
      <AnimatePresence>
        {previewContract && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-drawer-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE_LUXURY }}
              onClick={() => setPreviewContract(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              data-lenis-prevent
              initial={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
              animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
              transition={{ duration: 0.34, ease: EASE_LUXURY }}
              className="relative z-10 flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 text-[#141413] shadow-2xl sm:p-8"
            >
              <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-5">
                <div>
                  <span className="inline-flex rounded-full bg-[#8B001C]/10 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8B001C]">
                    {previewContract.category} · {previewContract.fileType}
                  </span>
                  <h2
                    id="vault-drawer-title"
                    className="mt-3 font-['Instrument_Serif',serif] text-3xl leading-[1.1] font-normal text-[#0A0A0A]"
                  >
                    {previewContract.name}
                  </h2>
                  <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
                    {previewContract.counterparty}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewContract(null)}
                  aria-label="Close preview drawer"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white"
                >
                  <X size={17} strokeWidth={1.9} />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {[
                  { label: 'Status', value: previewContract.status, icon: FileText },
                  { label: 'Owner', value: previewContract.owner, icon: User },
                  { label: 'Last Updated', value: formatDate(previewContract.lastUpdated), icon: Calendar },
                  { label: 'File Size', value: previewContract.size, icon: FileCode2 },
                ].map(({ label, value, icon: Icon }) => (
                  <div
                    key={label}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5"
                  >
                    <p className="flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]">
                      <Icon size={12} strokeWidth={1.9} />
                      <span>{label}</span>
                    </p>
                    <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A]">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              {parentContract && (
                <div className="mt-4 rounded-xl border border-[#8B001C]/25 bg-[#8B001C]/[0.05] px-4 py-3">
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8B001C]">
                    Linked Parent Agreement
                  </p>
                  <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A]">
                    {parentContract.name}
                  </p>
                </div>
              )}

              <div className="mt-6">
                <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5B57]">
                  Summary
                </h3>
                <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#3F3F46]">
                  {previewContract.summary}
                </p>
              </div>

              <AiAssistantPanel contractId={previewContract.id} variant="light" />

              <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#8B001C] shadow-sm">
                  <FileText size={20} strokeWidth={1.7} />
                </span>
                <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                  Document preview coming soon
                </p>
                <p className="mt-1 max-w-xs font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                  Inline document rendering and clause-level annotations will arrive in a future step.
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Upload / Create Contract Modal */}
      <AnimatePresence>
        {uploadOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-upload-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE_LUXURY }}
              onClick={handleCloseUpload}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              data-lenis-prevent
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.28, ease: EASE_LUXURY }}
              className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] bg-white p-6 text-[#141413] shadow-2xl sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="vault-upload-title"
                    className="font-['Instrument_Serif',serif] text-3xl font-normal text-[#0A0A0A]"
                  >
                    Upload contract
                  </h2>
                  <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    Add a new agreement to your ClauseVault workspace.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCloseUpload}
                  aria-label="Close upload modal"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white"
                >
                  <X size={17} strokeWidth={1.9} />
                </button>
              </div>

              <form onSubmit={handleCreateContract} noValidate className="mt-5 space-y-4">
                <div
                  onDragOver={(event) => {
                    event.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault()
                    setDragging(false)
                    acceptFile(event.dataTransfer.files?.[0])
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      fileInputRef.current?.click()
                    }
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-5 text-center transition-colors duration-200 ${
                    dragging
                      ? 'border-[#8B001C] bg-[#8B001C]/10'
                      : 'border-neutral-300 bg-neutral-50 hover:border-[#8B001C] hover:bg-[#8B001C]/[0.03]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    className="hidden"
                    onChange={(event) => {
                      acceptFile(event.target.files?.[0])
                      event.target.value = ''
                    }}
                  />
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#8B001C] shadow-sm">
                    <UploadCloud size={18} strokeWidth={1.8} />
                  </span>
                  <p className="mt-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#0A0A0A]">
                    Optional: attach PDF, DOCX, or TXT file to prefill title/text
                  </p>
                </div>

                {selectedFile && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText size={16} strokeWidth={1.8} className="shrink-0 text-emerald-700" />
                      <div className="min-w-0">
                        <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#0A0A0A]">
                          {selectedFile.name}
                        </p>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] text-emerald-700">
                          {formatFileSize(selectedFile.size)}
                        </p>
                      </div>
                    </div>
                    <CheckCircle2 size={16} strokeWidth={2} className="shrink-0 text-emerald-600" />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="upload-title"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Contract Title *
                    </label>
                    <input
                      id="upload-title"
                      type="text"
                      required
                      aria-invalid={Boolean(uploadFieldErrors.title)}
                      value={uploadForm.title}
                      onChange={(e) => updateUploadField('title', e.target.value)}
                      placeholder="e.g. Enterprise SaaS MSA"
                      className={`w-full rounded-xl border px-3.5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.title
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    />
                    {uploadFieldErrors.title && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.title}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="upload-client"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Counterparty / Client *
                    </label>
                    <input
                      id="upload-client"
                      type="text"
                      required
                      aria-invalid={Boolean(uploadFieldErrors.clientName)}
                      value={uploadForm.clientName}
                      onChange={(e) => updateUploadField('clientName', e.target.value)}
                      placeholder="e.g. Acme Global Corp"
                      className={`w-full rounded-xl border px-3.5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.clientName
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    />
                    {uploadFieldErrors.clientName && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.clientName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                  <div>
                    <label
                      htmlFor="upload-category"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Type *
                    </label>
                    <select
                      id="upload-category"
                      required
                      aria-invalid={Boolean(uploadFieldErrors.category)}
                      value={uploadForm.category}
                      onChange={(e) => updateUploadField('category', e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.category
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    >
                      <option value="MSA">MSA</option>
                      <option value="NDA">NDA</option>
                      <option value="SOW">SOW</option>
                      <option value="Template">Template</option>
                    </select>
                    {uploadFieldErrors.category && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.category}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="upload-status"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Status *
                    </label>
                    <select
                      id="upload-status"
                      required
                      aria-invalid={Boolean(uploadFieldErrors.status)}
                      value={uploadForm.status}
                      onChange={(e) => updateUploadField('status', e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.status
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    >
                      <option value="Draft">Draft</option>
                      <option value="In Review">In Review</option>
                    </select>
                    {uploadFieldErrors.status && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.status}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="upload-payment"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Payment Terms *
                    </label>
                    <input
                      id="upload-payment"
                      type="text"
                      required
                      aria-invalid={Boolean(uploadFieldErrors.paymentTerms)}
                      value={uploadForm.paymentTerms}
                      onChange={(e) => updateUploadField('paymentTerms', e.target.value)}
                      placeholder="Net 30"
                      className={`w-full rounded-xl border px-3 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.paymentTerms
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    />
                    {uploadFieldErrors.paymentTerms && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.paymentTerms}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="upload-value"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Deal Value ($) *
                    </label>
                    <input
                      id="upload-value"
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      aria-invalid={Boolean(uploadFieldErrors.dealValue)}
                      value={uploadForm.dealValue}
                      onChange={(e) => updateUploadField('dealValue', e.target.value)}
                      placeholder="120000"
                      className={`w-full rounded-xl border px-3 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.dealValue
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    />
                    {uploadFieldErrors.dealValue && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.dealValue}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="upload-renewal"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Renewal Date *
                    </label>
                    <input
                      id="upload-renewal"
                      type="date"
                      required
                      aria-invalid={Boolean(uploadFieldErrors.renewalDate)}
                      value={uploadForm.renewalDate}
                      onChange={(e) => updateUploadField('renewalDate', e.target.value)}
                      className={`w-full rounded-xl border px-3.5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.renewalDate
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    />
                    {uploadFieldErrors.renewalDate && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.renewalDate}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="upload-expiry"
                      className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                    >
                      Expiry Date *
                    </label>
                    <input
                      id="upload-expiry"
                      type="date"
                      required
                      aria-invalid={Boolean(uploadFieldErrors.expiryDate)}
                      value={uploadForm.expiryDate}
                      onChange={(e) => updateUploadField('expiryDate', e.target.value)}
                      className={`w-full rounded-xl border px-3.5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                        uploadFieldErrors.expiryDate
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50'
                      }`}
                    />
                    {uploadFieldErrors.expiryDate && (
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                        {uploadFieldErrors.expiryDate}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="upload-content"
                    className="mb-1 block font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5C5B57]"
                  >
                    Contract Text / Clauses *
                  </label>
                  <textarea
                    id="upload-content"
                    required
                    rows={5}
                    aria-invalid={Boolean(uploadFieldErrors.content)}
                    value={uploadForm.content}
                    onChange={(e) => updateUploadField('content', e.target.value)}
                    placeholder="Paste contract clauses here (scope, payment terms, liability cap, renewal window, termination notice)..."
                    className={`w-full rounded-xl border px-3.5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#880826] focus:bg-white ${
                      uploadFieldErrors.content
                        ? 'border-[#880826] bg-[#880826]/[0.04]'
                        : 'border-neutral-200 bg-neutral-50'
                    }`}
                  />
                  {uploadFieldErrors.content && (
                    <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#880826]">
                      {uploadFieldErrors.content}
                    </p>
                  )}
                </div>

                {uploadError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#880826]/35 bg-[#880826]/10 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#880826]"
                  >
                    {uploadError}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <motion.button
                    type="button"
                    onClick={handleCloseUpload}
                    disabled={uploading}
                    {...buttonMotion}
                    className={`rounded-full border border-neutral-200 bg-white px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] transition-colors hover:border-[#0A0A0A] disabled:opacity-50 ${MAROON_GLOW_HOVER}`}
                  >
                    Cancel
                  </motion.button>
                  <motion.button
                    type="submit"
                    disabled={uploading}
                    {...buttonMotion}
                    className={`rounded-full bg-[#8B001C] px-6 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
                  >
                    {uploading ? 'Saving...' : 'Save Contract'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
