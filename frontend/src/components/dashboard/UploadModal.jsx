import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, FileText, UploadCloud, X } from 'lucide-react'
import { EASE_LUXURY } from '../../lib/motion'

const ACCEPTED_EXTENSIONS = ['.pdf', '.docx']

function isValidContractFile(file) {
  if (!file?.name) return false
  const lower = file.name.toLowerCase()
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function UploadModal({ isOpen, onClose }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  const handleClose = () => {
    setDragging(false)
    setError('')
    setSelectedFile(null)
    onClose()
  }

  const acceptFile = (file) => {
    setError('')
    if (!file) return
    if (!isValidContractFile(file)) {
      setSelectedFile(null)
      setError('Only PDF and DOCX files are supported.')
      return
    }
    setSelectedFile(file)
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_LUXURY }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          {/* Modal Dialog */}
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.28, ease: EASE_LUXURY }}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-white/10 bg-[#141416] p-6 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.88)] sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="upload-modal-title"
                  className="font-['Instrument_Serif',serif] text-3xl font-normal tracking-[-0.015em] text-white"
                >
                  Upload Contract
                </h2>
                <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
                  Select a PDF or DOCX agreement to inspect locally.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close upload modal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/65 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C]/20 hover:text-white"
              >
                <X size={17} strokeWidth={1.9} />
              </button>
            </div>

            {/* Drag-and-Drop Zone */}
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
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  inputRef.current?.click()
                }
              }}
              className={`mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-colors duration-200 ${
                dragging
                  ? 'border-[#8B001C] bg-[#8B001C]/15'
                  : 'border-white/15 bg-[#0A0A0A] hover:border-[#8B001C]/70 hover:bg-white/[0.02]'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(event) => {
                  acceptFile(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-[#141416] text-white/80">
                <UploadCloud size={22} strokeWidth={1.7} />
              </span>
              <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white">
                Drag and drop your contract here
              </p>
              <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
                or click to browse · PDF or DOCX only
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#8B001C]/60 bg-[#8B001C]/15 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white"
              >
                {error}
              </div>
            )}

            {selectedFile && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <FileText size={18} strokeWidth={1.8} className="shrink-0 text-emerald-300" />
                  <div className="min-w-0">
                    <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white">
                      {selectedFile.name}
                    </p>
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-emerald-200/80">
                      {formatFileSize(selectedFile.size)}
                    </p>
                  </div>
                </div>
                <CheckCircle2 size={17} strokeWidth={2} className="shrink-0 text-emerald-400" />
              </div>
            )}

            <p className="mt-5 text-center font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/45">
              Select a file to preview attachment details
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-full border border-white/15 bg-transparent px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white/75 transition-colors hover:border-white/30 hover:text-white"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleClose}
                disabled={!selectedFile}
                className="rounded-full bg-[#8B001C] px-6 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#A30021] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
