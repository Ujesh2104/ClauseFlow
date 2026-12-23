// ClauseFlow — Pure renewal date & radar/timeline calculation helpers (no hardcoded counts)

const MS_PER_DAY = 1000 * 60 * 60 * 24

// Radar geometry (SVG viewBox 360 x 360)
export const RADAR_SIZE = 360
export const RADAR_CENTER = 180
export const RADAR_RINGS = [
  { days: 30, radius: 56, label: '30d' },
  { days: 60, radius: 100, label: '60d' },
  { days: 90, radius: 144, label: '90d' },
]
export const RADAR_OUTER_EDGE = 158

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function parseIsoDate(iso) {
  if (!iso) return null
  const parsed = new Date(`${iso}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed)
}

export function getDaysUntilExpiry(expiryDate, now = new Date()) {
  const expiry = parseIsoDate(expiryDate)
  if (!expiry) return null
  const today = startOfDay(now)
  return Math.round((expiry.getTime() - today.getTime()) / MS_PER_DAY)
}

export function getRenewalBucket(daysLeft) {
  if (daysLeft === null) return 'Later'
  if (daysLeft < 0) return 'Overdue'
  if (daysLeft <= 30) return '0-30'
  if (daysLeft <= 60) return '31-60'
  if (daysLeft <= 90) return '61-90'
  return 'Later'
}

export function getBucketBadgeLabel(daysLeft) {
  if (daysLeft === null) return 'No date'
  if (daysLeft < 0) return 'Overdue'
  if (daysLeft === 0) return 'Due today'
  if (daysLeft === 1) return '1 day left'
  if (daysLeft > 90) return 'Later'
  return `${daysLeft} days left`
}

export function formatExactDaysLeft(daysLeft) {
  if (daysLeft === null) return 'No expiry date'
  if (daysLeft < 0) {
    const overdueDays = Math.abs(daysLeft)
    return `Overdue (${overdueDays} ${overdueDays === 1 ? 'day' : 'days'} ago)`
  }
  if (daysLeft === 0) return 'Due today'
  if (daysLeft === 1) return '1 day left'
  return `${daysLeft} days left`
}

export function mapDaysToRadarRadius(daysLeft) {
  if (daysLeft === null || daysLeft > 90) return RADAR_OUTER_EDGE
  if (daysLeft <= 0) return 22
  if (daysLeft <= 30) {
    return 26 + ((daysLeft / 30) * (56 - 26))
  }
  if (daysLeft <= 60) {
    return 56 + (((daysLeft - 30) / 30) * (100 - 56))
  }
  return 100 + (((daysLeft - 60) / 30) * (144 - 100))
}

// Deterministic well-spaced angle per contract so dots never jump randomly on refresh
function getRadarAngleRadians(id = '', index = 0, total = 1) {
  const baseAngles = [-42, 138, 28, -125, 82, 200]
  if (index < baseAngles.length && total <= baseAngles.length) {
    return (baseAngles[index] * Math.PI) / 180
  }
  let hash = 0
  for (let i = 0; i < String(id).length; i += 1) {
    hash = (hash * 31 + String(id).charCodeAt(i)) % 360
  }
  return ((hash + (360 / Math.max(total, 1)) * index) % 360) * (Math.PI / 180)
}

export function enrichRenewals(contracts = [], now = new Date()) {
  const safeList = Array.isArray(contracts) ? contracts : []
  const items = safeList.map((contract, index) => {
    const expiryDate = contract.expiryDate || contract.renewalDate || ''
    const daysLeft = getDaysUntilExpiry(expiryDate, now)
    const bucket = getRenewalBucket(daysLeft)
    const radius = mapDaysToRadarRadius(daysLeft)
    const angle = getRadarAngleRadians(contract.id, index, safeList.length)
    const dx = Math.cos(angle) * radius
    const dy = Math.sin(angle) * radius
    const isUrgent = daysLeft !== null && daysLeft <= 30
    const isBeyondYear = daysLeft !== null && daysLeft > 365

    // Timeline fraction across next 12 months (0 = today, 1 = 365 days out)
    const timelineFraction =
      daysLeft === null
        ? 1
        : Math.max(0.02, Math.min(0.98, daysLeft / 365))

    return {
      ...contract,
      expiryDate,
      daysLeft,
      bucket,
      badgeLabel: getBucketBadgeLabel(daysLeft),
      exactDaysLabel: formatExactDaysLeft(daysLeft),
      isUrgent,
      isBeyondYear,
      radarX: RADAR_CENTER + dx,
      radarY: RADAR_CENTER + dy,
      timelineFraction,
    }
  })

  // Sort soonest expiry first (overdue first, unknown last)
  const sorted = items.sort((a, b) => {
    if (a.daysLeft === null && b.daysLeft === null) return 0
    if (a.daysLeft === null) return 1
    if (b.daysLeft === null) return -1
    return a.daysLeft - b.daysLeft
  })

  // Assign vertical lane indices so nearby/clamped timeline markers never overlap
  const placedFractions = []
  return sorted.map((item) => {
    let lane = 0
    while (
      placedFractions.some(
        (placed) =>
          placed.lane === lane && Math.abs(placed.fraction - item.timelineFraction) < 0.2
      )
    ) {
      lane += 1
    }
    placedFractions.push({ lane, fraction: item.timelineFraction })
    return { ...item, timelineLane: lane }
  })
}

export function computeRenewalCounts(renewals = []) {
  return renewals.reduce(
    (acc, item) => {
      if (item.bucket === '0-30') acc['0-30'] += 1
      else if (item.bucket === '31-60') acc['31-60'] += 1
      else if (item.bucket === '61-90') acc['61-90'] += 1
      else if (item.bucket === 'Overdue') acc.Overdue += 1
      else acc.Later += 1
      return acc
    },
    { '0-30': 0, '31-60': 0, '61-90': 0, Overdue: 0, Later: 0 }
  )
}

export function getNext12Months(now = new Date()) {
  const months = []
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1)
    months.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      year: d.getFullYear(),
    })
  }
  return months
}

export function isStrictlyLaterDate(candidateIso, currentIso) {
  const candidate = parseIsoDate(candidateIso)
  if (!candidate) return false
  const current = parseIsoDate(currentIso)
  if (!current) return true
  return candidate.getTime() > current.getTime()
}
