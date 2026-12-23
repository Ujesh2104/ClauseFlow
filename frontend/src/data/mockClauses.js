// ClauseFlow — Mock clause data for the 3 existing contracts (c1, c2, c3)
// Shared by RiskLens, RuleGuard, PlainSpeak, AskClause, and later PulseScore.

export const MOCK_CLAUSES = {
  c1: [
    {
      id: 'c1-liability',
      contractId: 'c1',
      title: 'Liability Cap',
      section: 'Section 7.1',
      risk: 'High',
      reason: 'Aggregate cap is set to 2× prior 12-month fees, exceeding the standard 1× limit.',
      text: 'Total aggregate liability under this Agreement shall not exceed two times the fees paid in the prior twelve months, except for willful misconduct.',
      plainExplanation:
        'If something goes wrong, either side can claim up to double what was paid in the past year. Deliberate wrongdoing has no cap.',
      hasLiabilityCap: true,
      keywords: ['liability', 'cap', 'damages', 'limit', 'aggregate', 'misconduct'],
    },
    {
      id: 'c1-payment',
      contractId: 'c1',
      title: 'Payment Terms',
      section: 'Section 4.2',
      risk: 'Medium',
      reason: 'Net-60 window on milestone invoices creates slower cash flow than the 45-day playbook limit.',
      text: 'All undisputed milestone invoices are payable within sixty (60) days of receipt via ACH or bank transfer.',
      plainExplanation:
        'Once an invoice is received and agreed upon, it must be paid within 60 days by bank transfer or ACH.',
      paymentDays: 60,
      keywords: ['payment', 'invoice', 'pay', 'net', 'days', 'ach', 'billing', 'fees'],
    },
    {
      id: 'c1-security',
      contractId: 'c1',
      title: 'Data Security & Breach Notice',
      section: 'Section 9.3',
      risk: 'High',
      reason: '48-hour breach notice window carries tight operational SLA penalties if missed.',
      text: 'Vendor shall maintain SOC 2 Type II safeguards and notify Customer within forty-eight (48) hours of any confirmed security incident.',
      plainExplanation:
        'The vendor must follow strong SOC 2 security rules and alert the customer within 48 hours if a confirmed security breach happens.',
      keywords: ['security', 'data', 'breach', 'soc', 'incident', 'notify', 'privacy'],
    },
    {
      id: 'c1-termination',
      contractId: 'c1',
      title: 'Termination & Notice',
      section: 'Section 11.1',
      risk: 'Low',
      reason: 'Standard mutual convenience termination clause with adequate 30-day transition window.',
      text: 'Either party may terminate this Agreement for convenience upon thirty (30) days prior written notice to the other party.',
      plainExplanation:
        'Either company can end this contract for any reason by sending a written notice at least 30 days in advance.',
      noticeDays: 30,
      keywords: ['terminate', 'termination', 'cancel', 'notice', 'exit', 'end'],
    },
  ],
  c2: [
    {
      id: 'c2-milestones',
      contractId: 'c2',
      title: 'Milestone Schedule',
      section: 'Section 2.1',
      risk: 'Medium',
      reason: 'Compressed two-week production setup increases delivery risk during peak onboarding.',
      text: 'Kickoff and production environment setup will conclude within two weeks of execution with twice-weekly status reviews.',
      plainExplanation:
        'Setup starts right after signing and must finish in two weeks, with progress check-ins twice a week.',
      keywords: ['milestone', 'schedule', 'timeline', 'setup', 'kickoff', 'weeks'],
    },
    {
      id: 'c2-payment',
      contractId: 'c2',
      title: 'Payment Terms',
      section: 'Section 3.1',
      risk: 'Low',
      reason: 'Standard Net-30 invoice payment window complies with company cash-flow policy.',
      text: 'Onboarding fees are invoiced upon kickoff and payable within thirty (30) days of invoice date.',
      plainExplanation:
        'The onboarding fee is billed when work begins and must be paid within 30 days.',
      paymentDays: 30,
      keywords: ['payment', 'invoice', 'pay', 'fees', 'billing', 'days'],
    },
    {
      id: 'c2-acceptance',
      contractId: 'c2',
      title: 'Acceptance Criteria',
      section: 'Section 2.4',
      risk: 'Low',
      reason: 'Clear 5-business-day sign-off window prevents indefinite review loops.',
      text: 'Customer has five business days to review each milestone deliverable and submit written approval or feedback.',
      plainExplanation:
        'After receiving a deliverable, the customer gets 5 business days to either approve it in writing or share feedback.',
      keywords: ['acceptance', 'deliverable', 'review', 'approve', 'feedback'],
    },
    {
      id: 'c2-termination',
      contractId: 'c2',
      title: 'Termination Notice',
      section: 'Section 5.2',
      risk: 'Medium',
      reason: '15-day notice period is shorter than the standard 30-day minimum wind-down buffer.',
      text: 'Either party may pause or terminate this Statement of Work with fifteen (15) days written notice.',
      plainExplanation:
        'Either side can stop this Statement of Work by giving just 15 days written notice.',
      noticeDays: 15,
      keywords: ['terminate', 'termination', 'cancel', 'notice', 'pause', 'end'],
    },
  ],
  c3: [
    {
      id: 'c3-term',
      contractId: 'c3',
      title: 'Confidentiality Term',
      section: 'Section 3.1',
      risk: 'Low',
      reason: 'Balanced three-year protection term aligns with standard vendor NDA policy.',
      text: 'Confidentiality obligations shall remain in effect for three years following the date of disclosure or termination.',
      plainExplanation:
        'Both sides must keep shared secrets private for 3 years after the information is shared or the agreement ends.',
      keywords: ['confidential', 'confidentiality', 'term', 'years', 'secret', 'duration'],
    },
    {
      id: 'c3-disclosure',
      contractId: 'c3',
      title: 'Permitted Disclosures',
      section: 'Section 2.2',
      risk: 'Low',
      reason: 'Restricts sharing strictly to employees and legal advisors under written obligations.',
      text: 'Receiving party may share confidential information with employees and legal advisors bound by written confidentiality terms.',
      plainExplanation:
        'The side receiving private information can share it only with its staff and lawyers who also have signed confidentiality rules.',
      keywords: ['disclosure', 'share', 'employees', 'advisors', 'lawyers', 'permitted'],
    },
    {
      id: 'c3-remedies',
      contractId: 'c3',
      title: 'Liability & Remedies',
      section: 'Section 4.1',
      risk: 'Medium',
      reason: 'No explicit monetary liability cap is stated inside the standalone NDA.',
      text: 'Any breach of confidentiality may entitle the disclosing party to seek injunctive relief and equitable remedies without waiving damages.',
      plainExplanation:
        'If private info is leaked, the owner can ask a court to stop the leak right away and can still seek money for damages.',
      hasLiabilityCap: false,
      keywords: ['liability', 'cap', 'remedy', 'remedies', 'damages', 'injunctive', 'breach'],
    },
    {
      id: 'c3-termination',
      contractId: 'c3',
      title: 'Termination Notice',
      section: 'Section 5.1',
      risk: 'Low',
      reason: 'Mutual 30-day termination notice meets standard playbook expectations.',
      text: 'Either party may terminate this NDA upon thirty (30) days prior written notice, while existing confidentiality duties survive.',
      plainExplanation:
        'Either side can end this NDA with 30 days written notice, though secrets already shared must still stay confidential.',
      noticeDays: 30,
      keywords: ['terminate', 'termination', 'cancel', 'notice', 'survive', 'end'],
    },
  ],
}
