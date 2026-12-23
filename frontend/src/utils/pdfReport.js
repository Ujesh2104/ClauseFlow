// ClauseFlow — Shared A4 PDF Report Template (dynamic import of jspdf + jspdf-autotable)
// Loaded lazily ONLY when the user clicks "Download PDF".

import { formatDate } from './formatDate'

const MAROON_RGB = [139, 0, 28] // #8B001C
const DARK_RGB = [10, 10, 10] // #0A0A0A
const MUTED_RGB = [92, 91, 87]

export function getPdfFilename(slug) {
  const today = new Date().toISOString().slice(0, 10)
  return `clauseflow-${slug}-${today}.pdf`
}

export async function generateClauseFlowPdf({
  title,
  subtitle = '',
  filenameSlug = 'report',
  summaryPairs = [], // [{ label, value }]
  tables = [], // [{ heading, head: [string[]], body: [string[][]] }]
}) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const autoTable = autoTableModule.default || autoTableModule.autoTable
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 16
  const todayLabel = formatDate(new Date())

  // Top Header Band
  doc.setFillColor(...DARK_RGB)
  doc.rect(0, 0, pageWidth, 30, 'F')
  doc.setFillColor(...MAROON_RGB)
  doc.rect(0, 30, pageWidth, 2, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('ClauseFlow', marginX, 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(210, 210, 210)
  doc.text(title, marginX, 22)

  doc.setFontSize(8.5)
  doc.text(todayLabel, pageWidth - marginX, 14, { align: 'right' })
  doc.text('Contract Pulse Report', pageWidth - marginX, 22, { align: 'right' })

  let cursorY = 42

  if (subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(...MUTED_RGB)
    const wrapped = doc.splitTextToSize(subtitle, pageWidth - marginX * 2)
    doc.text(wrapped, marginX, cursorY)
    cursorY += wrapped.length * 5 + 4
  }

  // Optional Summary Key-Value Pairs Table
  if (summaryPairs.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      head: [['Metric', 'Value']],
      body: summaryPairs.map((pair) => [String(pair.label), String(pair.value)]),
      theme: 'grid',
      margin: { left: marginX, right: marginX },
      headStyles: {
        fillColor: MAROON_RGB,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
      },
      bodyStyles: {
        textColor: DARK_RGB,
        fontSize: 9,
        cellPadding: 3,
      },
      alternateRowStyles: {
        fillColor: [248, 247, 246],
      },
    })
    cursorY = doc.lastAutoTable.finalY + 10
  }

  // Sections & Tables
  for (const table of tables) {
    if (cursorY > pageHeight - 40) {
      doc.addPage()
      cursorY = 20
    }
    if (table.heading) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(...DARK_RGB)
      doc.text(table.heading, marginX, cursorY)
      cursorY += 4
    }

    autoTable(doc, {
      startY: cursorY,
      head: table.head,
      body: table.body,
      theme: 'striped',
      margin: { left: marginX, right: marginX, bottom: 20 },
      headStyles: {
        fillColor: MAROON_RGB,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      bodyStyles: {
        textColor: DARK_RGB,
        fontSize: 8.5,
        cellPadding: 2.8,
      },
      alternateRowStyles: {
        fillColor: [248, 247, 246],
      },
    })
    cursorY = doc.lastAutoTable.finalY + 10
  }

  // Page Numbers & "Demo data" footer on EVERY page
  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i)
    doc.setDrawColor(225, 225, 225)
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED_RGB)
    doc.text('Demo data', marginX, pageHeight - 9)
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - marginX, pageHeight - 9, {
      align: 'right',
    })
  }

  const filename = getPdfFilename(filenameSlug)
  doc.save(filename)
  return filename
}
