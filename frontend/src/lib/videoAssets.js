// Reusable ClauseFlow video asset registry
// Note: filenames containing Unicode ellipsis (…) are safely URI-encoded.

const toVideoUrl = (filename) => `/videos/${encodeURIComponent(filename)}`

export const VIDEO_ASSETS = {
  hero: {
    id: 'hero',
    slot: 'Hero Boardroom',
    label: 'Boardroom Partnership',
    file: 'Executives_shaking_hands_in_boar…_ea6982cd.mp4',
    src: toVideoUrl('Executives_shaking_hands_in_boar…_ea6982cd.mp4'),
  },
  insights: {
    id: 'insights',
    slot: 'Insights Carousel',
    label: 'Contract Review',
    file: 'Executive_turning_contract_binde…_39e93022.mp4',
    src: toVideoUrl('Executive_turning_contract_binde…_39e93022.mp4'),
  },
  workflow: {
    id: 'workflow',
    slot: 'Workflow Pill',
    label: 'Signature Craft',
    file: 'Fountain_pen_writing_on_paper_2f775313.mp4',
    src: toVideoUrl('Fountain_pen_writing_on_paper_2f775313.mp4'),
  },
  impact: {
    id: 'impact',
    slot: 'Impact Banner',
    label: 'Executive Handshake',
    file: 'Executives_exchanging_handshake_…_8760c04c.mp4',
    src: toVideoUrl('Executives_exchanging_handshake_…_8760c04c.mp4'),
  },
}

export const HERO_VIDEO_LIST = [
  VIDEO_ASSETS.hero,
  VIDEO_ASSETS.insights,
  VIDEO_ASSETS.workflow,
  VIDEO_ASSETS.impact,
]
