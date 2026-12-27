import { useId } from 'react'

// Shared path for one half of the official unboxed intertwined crimson ribbon loop.
export const RIBBON_ARM_PATH =
  'M 61 13.76 A 32 32 0 1 0 60 61.15 C 66 56.5 74 50 80 44.5 L 72 33.5 C 65 38 56 44 49.5 49.1 A 16 16 0 1 1 51.9 27.5 Z'

const BEVEL_HIGHLIGHT_PATH =
  'M 7.8 39 C 11 54 25 65 44 65 L 49 54 C 31 54 21 44 21 31 Z'

const FOLD_CREASE_PATH =
  'M 10 43 C 14 55 26 63 42 64 L 44 61 C 28 60 17 52 13 40 Z'

/**
 * Pure unboxed intertwined crimson ribbon mark (#880826 / #B3102D).
 * Renders with a fully transparent background so it integrates cleanly on light or dark surfaces.
 */
export function ClauseFlowMark({ className = 'h-8 w-auto', decorative = false }) {
  const uid = useId().replace(/:/g, '')
  const gradAId = `cf-grad-a-${uid}`
  const gradBId = `cf-grad-b-${uid}`
  const bevelId = `cf-bevel-${uid}`
  const shadowTopId = `cf-shadow-top-${uid}`
  const shadowBotId = `cf-shadow-bot-${uid}`
  const topBridgeId = `cf-top-bridge-${uid}`

  return (
    <svg
      viewBox="0 0 120 74"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={decorative ? 'true' : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'ClauseFlow'}
      className={className}
    >
      <defs>
        <linearGradient id={gradAId} x1="10" y1="8" x2="82" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D041B" />
          <stop offset="48%" stopColor="#880826" />
          <stop offset="100%" stopColor="#B3102D" />
        </linearGradient>

        <linearGradient id={gradBId} x1="12" y1="68" x2="84" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#72041D" />
          <stop offset="50%" stopColor="#880826" />
          <stop offset="100%" stopColor="#B3102D" />
        </linearGradient>

        <linearGradient id={bevelId} x1="8" y1="36" x2="48" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D62848" stopOpacity="0.82" />
          <stop offset="58%" stopColor="#B3102D" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#880826" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={shadowTopId} x1="59" y1="18" x2="45" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#260008" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#260008" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={shadowBotId} x1="60" y1="56" x2="76" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#260008" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#260008" stopOpacity="0" />
        </linearGradient>

        <clipPath id={topBridgeId}>
          <rect x="34" y="0" width="48" height="36" />
        </clipPath>
      </defs>

      {/* Piece B (Right loop -> top-center -> center-left tip) */}
      <g transform="rotate(180 60 37)">
        <path d={RIBBON_ARM_PATH} fill={`url(#${gradBId})`} />
        <path d={BEVEL_HIGHLIGHT_PATH} fill={`url(#${bevelId})`} />
        <path d={FOLD_CREASE_PATH} fill="#4A0010" fillOpacity="0.38" />
      </g>

      {/* Bottom underpass shadow on Piece B where Piece A crosses over */}
      <path
        d="M 59 59 C 65 62 72 64 79 65 L 74 52 C 69 51 64 49 60 47 Z"
        fill={`url(#${shadowBotId})`}
      />

      {/* Piece A (Left loop -> bottom-center over -> center-right tip) */}
      <path d={RIBBON_ARM_PATH} fill={`url(#${gradAId})`} />
      <path d={BEVEL_HIGHLIGHT_PATH} fill={`url(#${bevelId})`} />
      <path d={FOLD_CREASE_PATH} fill="#4A0010" fillOpacity="0.38" />

      {/* Top underpass shadow on Piece A where Piece B crosses over */}
      <path
        d="M 46 10 C 52 10 57 12 61 14 L 52 27 C 48 24 44 22 39 21 Z"
        fill={`url(#${shadowTopId})`}
      />

      {/* Piece B top-bridge cap cleanly overlapping Piece A */}
      <g clipPath={`url(#${topBridgeId})`}>
        <g transform="rotate(180 60 37)">
          <path d={RIBBON_ARM_PATH} fill={`url(#${gradBId})`} />
          <path d={BEVEL_HIGHLIGHT_PATH} fill={`url(#${bevelId})`} />
          <path d={FOLD_CREASE_PATH} fill="#4A0010" fillOpacity="0.38" />
        </g>
      </g>
    </svg>
  )
}

const SIZE_STYLES = {
  sm: {
    mark: 'h-[18px] w-auto',
    text: 'text-[15px]',
    gap: 'gap-1.5',
    tagline: 'text-[7.5px]',
  },
  md: {
    mark: 'h-[21px] w-auto sm:h-[23px]',
    text: 'text-[17px] sm:text-[18px]',
    gap: 'gap-2',
    tagline: 'text-[8px]',
  },
  lg: {
    mark: 'h-8 w-auto sm:h-9',
    text: 'text-[22px] sm:text-[24px]',
    gap: 'gap-2.5',
    tagline: 'text-[9px]',
  },
}

/**
 * Unified ClauseFlow brand logo: unboxed intertwined crimson ribbon SVG + "ClauseFlow".
 * Zero background square or dark/white container box.
 */
export default function ClauseFlowLogo({
  theme = 'dark',
  layout = 'horizontal',
  size = 'md',
  showTagline = false,
  className = '',
}) {
  const styles = SIZE_STYLES[size] || SIZE_STYLES.md
  const isLightSurface = theme === 'light'
  const clauseColor = isLightSurface ? 'text-[#880826]' : 'text-[#C81838]'
  const flowColor = isLightSurface ? 'text-[#0A0A0A]' : 'text-white'
  const taglineColor = isLightSurface ? 'text-[#666666]' : 'text-white/45'

  if (layout === 'stacked') {
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <ClauseFlowMark className={styles.mark} decorative />
        <div
          className={`mt-2.5 font-['Plus_Jakarta_Sans',sans-serif] leading-none font-bold tracking-[-0.03em] ${styles.text}`}
        >
          <span className={clauseColor}>Clause</span>
          <span className={`font-semibold ${flowColor}`}>Flow</span>
        </div>
        {showTagline && (
          <span
            className={`mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] font-medium uppercase tracking-[0.28em] ${styles.tagline} ${taglineColor}`}
          >
            AI CONTRACT INTELLIGENCE
          </span>
        )}
      </div>
    )
  }

  return (
    <div className={`inline-flex items-center select-none ${styles.gap} ${className}`}>
      <ClauseFlowMark className={`shrink-0 ${styles.mark}`} decorative />
      <div className="flex flex-col">
        <span
          className={`font-['Plus_Jakarta_Sans',sans-serif] leading-none font-bold tracking-[-0.03em] ${styles.text}`}
        >
          <span className={clauseColor}>Clause</span>
          <span className={`font-semibold ${flowColor}`}>Flow</span>
        </span>
        {showTagline && (
          <span
            className={`mt-1 font-['Plus_Jakarta_Sans',sans-serif] font-medium uppercase tracking-[0.24em] ${styles.tagline} ${taglineColor}`}
          >
            AI CONTRACT INTELLIGENCE
          </span>
        )}
      </div>
    </div>
  )
}
