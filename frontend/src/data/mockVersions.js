// ClauseFlow — Short mock version histories keyed by the 3 existing contract IDs

export const MOCK_VERSIONS = {
  c1: [
    {
      id: 'c1-v1',
      contractId: 'c1',
      version: 'v1',
      number: 1,
      summary: 'Initial master agreement draft',
      author: 'Priya Nair',
      date: '2026-12-08',
      status: 'Draft',
      clauses: [
        {
          id: 'liability',
          title: 'Liability Cap',
          text: 'Total liability under this Agreement shall not exceed the fees paid in the prior six months.',
        },
        {
          id: 'payment',
          title: 'Payment Terms',
          text: 'All undisputed invoices are payable within forty-five days of receipt via bank transfer.',
        },
        {
          id: 'security',
          title: 'Data Security',
          text: 'Vendor shall maintain industry standard safeguards and notify Customer within five business days of any confirmed incident.',
        },
      ],
    },
    {
      id: 'c1-v2',
      contractId: 'c1',
      version: 'v2',
      number: 2,
      summary: 'Updated liability cap and payment window',
      author: 'Ananya Rao',
      date: '2026-12-15',
      status: 'In Review',
      clauses: [
        {
          id: 'liability',
          title: 'Liability Cap',
          text: 'Total liability under this Agreement shall not exceed the fees paid in the prior twelve months.',
        },
        {
          id: 'payment',
          title: 'Payment Terms',
          text: 'All undisputed invoices are payable within thirty days of receipt via bank transfer.',
        },
        {
          id: 'security',
          title: 'Data Security',
          text: 'Vendor shall maintain SOC 2 Type II safeguards and notify Customer within seventy-two hours of any confirmed incident.',
        },
      ],
    },
    {
      id: 'c1-v3',
      contractId: 'c1',
      version: 'v3',
      number: 3,
      summary: 'Updated liability cap, payment method and breach notice period',
      author: 'Priya Nair',
      date: '2026-12-22',
      status: 'In Review',
      clauses: [
        {
          id: 'liability',
          title: 'Liability Cap',
          text: 'Total aggregate liability under this Agreement shall not exceed two times the fees paid in the prior twelve months.',
        },
        {
          id: 'payment',
          title: 'Payment Terms',
          text: 'All undisputed invoices are payable within thirty days of receipt via ACH or bank transfer.',
        },
        {
          id: 'security',
          title: 'Data Security',
          text: 'Vendor shall maintain SOC 2 Type II safeguards and notify Customer within forty-eight hours of any confirmed security incident.',
        },
      ],
    },
  ],
  c2: [
    {
      id: 'c2-v1',
      contractId: 'c2',
      version: 'v1',
      number: 1,
      summary: 'Phase-one onboarding scope draft',
      author: 'Rohan Mehta',
      date: '2026-12-11',
      status: 'Draft',
      clauses: [
        {
          id: 'milestones',
          title: 'Milestone Schedule',
          text: 'Kickoff and environment setup will conclude within four weeks of execution with weekly status reviews.',
        },
        {
          id: 'acceptance',
          title: 'Acceptance Criteria',
          text: 'Customer has ten business days to review each deliverable and submit written feedback.',
        },
      ],
    },
    {
      id: 'c2-v2',
      contractId: 'c2',
      version: 'v2',
      number: 2,
      summary: 'Accelerated setup timeline for Q1 go-live',
      author: 'Rohan Mehta',
      date: '2026-12-20',
      status: 'Approved',
      clauses: [
        {
          id: 'milestones',
          title: 'Milestone Schedule',
          text: 'Kickoff and production environment setup will conclude within two weeks of execution with twice-weekly status reviews.',
        },
        {
          id: 'acceptance',
          title: 'Acceptance Criteria',
          text: 'Customer has five business days to review each milestone deliverable and submit written approval or feedback.',
        },
      ],
    },
  ],
  c3: [
    {
      id: 'c3-v1',
      contractId: 'c3',
      version: 'v1',
      number: 1,
      summary: 'Standard mutual confidentiality draft',
      author: 'Karan Kulkarni',
      date: '2026-12-09',
      status: 'Draft',
      clauses: [
        {
          id: 'term',
          title: 'Confidentiality Term',
          text: 'Confidentiality obligations shall remain in effect for two years following the date of disclosure.',
        },
        {
          id: 'disclosure',
          title: 'Permitted Disclosures',
          text: 'Receiving party may share confidential information with employees who need access for the evaluation.',
        },
      ],
    },
    {
      id: 'c3-v2',
      contractId: 'c3',
      version: 'v2',
      number: 2,
      summary: 'Extended term and advisor coverage',
      author: 'Karan Kulkarni',
      date: '2026-12-18',
      status: 'Executed',
      clauses: [
        {
          id: 'term',
          title: 'Confidentiality Term',
          text: 'Confidentiality obligations shall remain in effect for three years following the date of disclosure or termination.',
        },
        {
          id: 'disclosure',
          title: 'Permitted Disclosures',
          text: 'Receiving party may share confidential information with employees and legal advisors bound by written confidentiality terms.',
        },
      ],
    },
  ],
}
