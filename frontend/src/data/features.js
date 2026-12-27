// ClauseFlow — Single source of truth for navigation groups and feature pages

export const FEATURE_GROUPS = [
  {
    key: 'Contract Vault',
    title: 'Contract Vault',
    tagline: 'Structured storage and agreement history',
    items: [
      {
        slug: 'clausevault',
        name: 'ClauseVault',
        description: 'All your contracts and templates in one place.',
        group: 'Contract Vault',
        status: 'live',
      },
      {
        slug: 'hierarchy-tree',
        name: 'ClauseTree',
        description: 'Link master agreements to amendments and renewals.',
        group: 'Contract Vault',
        status: 'live',
      },
      {
        slug: 'version-snapshots',
        name: 'SnapTrail',
        description: 'Track every draft saved across negotiation rounds.',
        group: 'Contract Vault',
        status: 'live',
      },
    ],
  },
  {
    key: 'Contract Flow',
    title: 'Contract Flow',
    tagline: 'Coordinated approvals and renewal timing',
    items: [
      {
        slug: 'flowgate',
        name: 'FlowGate',
        description: 'Structured approvals with clear review stages.',
        group: 'Contract Flow',
        status: 'live',
      },
      {
        slug: 'renewradar',
        name: 'RenewRadar',
        description: 'Automated alerts before key renewal dates.',
        group: 'Contract Flow',
        status: 'live',
      },
      {
        slug: 'role-based-access',
        name: 'RoleKey',
        description: 'Tailored workspace permissions for every team.',
        group: 'Contract Flow',
        status: 'live',
      },
    ],
  },
  {
    key: 'Contract Lens',
    title: 'Contract Lens',
    tagline: 'Clear review, checks, and clause guidance',
    items: [
      {
        slug: 'risklens',
        name: 'RiskLens',
        description: 'Flag high-risk terms before executive review.',
        group: 'Contract Lens',
        status: 'live',
      },
      {
        slug: 'ruleguard',
        name: 'RuleGuard',
        description: 'Check incoming drafts against your playbook.',
        group: 'Contract Lens',
        status: 'live',
      },
      {
        slug: 'plainspeak',
        name: 'PlainSpeak',
        description: 'Explain complex clauses in clear plain English.',
        group: 'Contract Lens',
        status: 'live',
      },
      {
        slug: 'askclause',
        name: 'AskClause',
        description: 'Ask direct questions inside any contract.',
        group: 'Contract Lens',
        status: 'live',
      },
      {
        slug: 'redline-diff',
        name: 'RedlineSync',
        description: 'Compare draft changes side by side quickly.',
        group: 'Contract Lens',
        status: 'live',
      },
    ],
  },
  {
    key: 'Contract Bridge',
    title: 'Contract Bridge',
    tagline: 'Connected across your business tools',
    items: [
      {
        slug: 'e-signature',
        name: 'SignFlow',
        description: 'Route approved agreements straight to execution.',
        group: 'Contract Bridge',
        status: 'live',
      },
      {
        slug: 'crm-erp-sync',
        name: 'DealLink',
        description: 'Keep deal values and records aligned.',
        group: 'Contract Bridge',
        status: 'live',
      },
      {
        slug: 'rest-api-webhooks',
        name: 'HookPoint',
        description: 'Connect contract events across your stack.',
        group: 'Contract Bridge',
        status: 'live',
      },
    ],
  },
  {
    key: 'Contract Pulse',
    title: 'Contract Pulse',
    tagline: 'Visibility into health, trends, and activity',
    items: [
      {
        slug: 'pulsescore',
        name: 'Contract Tailoring',
        description: 'Rewrite risky clauses into a clean, negotiation-ready document.',
        group: 'Contract Pulse',
        status: 'live',
      },
      {
        slug: 'portfolio-analytics',
        name: 'PulseBoard',
        description: 'Spot cycle-time trends and review bottlenecks.',
        group: 'Contract Pulse',
        status: 'live',
      },
      {
        slug: 'audit-trail',
        name: 'TrustLog',
        description: 'Clear activity logs for edits and approvals.',
        group: 'Contract Pulse',
        status: 'live',
      },
    ],
  },
]

export const FEATURES = FEATURE_GROUPS.flatMap((group) => group.items)

export function getFeatureBySlug(slug) {
  return FEATURES.find((feature) => feature.slug === slug) || null
}
