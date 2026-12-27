package com.clauseflow.backend.config;

import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.ContractStatus;
import com.clauseflow.backend.entity.ContractVersion;
import com.clauseflow.backend.entity.User;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.ContractVersionRepository;
import com.clauseflow.backend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Component
@Order(2)
public class ContractSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(ContractSeeder.class);

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;
    private final ContractVersionRepository contractVersionRepository;

    @Value("${app.admin.email:admin@clauseflow.com}")
    private String adminEmail;

    public ContractSeeder(
            ContractRepository contractRepository,
            UserRepository userRepository,
            ContractVersionRepository contractVersionRepository
    ) {
        this.contractRepository = contractRepository;
        this.userRepository = userRepository;
        this.contractVersionRepository = contractVersionRepository;
    }

    @Override
    public void run(String... args) {
        long existingCount = contractRepository.count();
        if (existingCount >= 5) {
            ensureInitialVersions();
            log.info("Total contracts in database: {}. Skipping demo contract seeding.", existingCount);
            return;
        }

        User owner = userRepository.findByEmail(adminEmail.trim().toLowerCase())
                .orElseGet(() -> userRepository.findAll().stream().findFirst().orElse(null));

        if (owner == null) {
            log.warn("Skipping demo contract seeding: no users exist in the database yet.");
            return;
        }

        LocalDate today = LocalDate.now();
        List<Contract> demoContracts = List.of(
                buildContract(
                        "SaaS Master Subscription Agreement",
                        "Northstar Logistics Ltd.",
                        ContractStatus.APPROVED,
                        owner,
                        owner,
                        "Approved with standard 12-month liability cap.",
                        today.plusDays(25),
                        today.plusDays(55),
                        "HS-4012",
                        "HubSpot",
                        new BigDecimal("240000.00"),
                        """
                        1. SUBSCRIPTION & SCOPE
                        Provider grants Customer a non-exclusive, non-transferable right to access the ClauseFlow Enterprise Cloud Platform during the Subscription Term, subject to the service levels referenced in Exhibit B (not attached hereto).

                        2. FEES & PAYMENT TERMS
                        Customer shall pay annual subscription fees of $240,000 USD in advance, payable Net 30 from invoice date. Overdue amounts accrue interest at 1.5% per month. Fees are non-refundable except in cases of uncured Provider material breach.

                        3. TERM & AUTO-RENEWAL
                        The initial term is twelve (12) months. Thereafter, this Agreement automatically renews for successive 12-month terms at a 7% uplift unless either party delivers written notice of non-renewal at least sixty (60) days prior to the renewal date.

                        4. LIMITATION OF LIABILITY & INDEMNITY
                        Except for breaches of confidentiality or IP indemnification, each party's aggregate liability is capped at fees paid in the twelve (12) months preceding the claim. Provider's IP indemnity contains no monetary cap or geographic restriction.

                        5. TERMINATION
                        Either party may terminate for material breach not cured within thirty (30) days after written notice. Data export assistance following termination is billed at Provider's prevailing professional services rates.
                        """
                ),
                buildContract(
                        "Enterprise Mutual Non-Disclosure Agreement",
                        "Vanguard Cloud Systems Inc.",
                        ContractStatus.PENDING_REVIEW,
                        owner,
                        null,
                        null,
                        today.plusDays(18),
                        today.plusDays(365),
                        "SF-8821",
                        "Salesforce",
                        new BigDecimal("85000.00"),
                        """
                        1. DEFINITION OF CONFIDENTIAL INFORMATION
                        "Confidential Information" includes all technical, commercial, pricing, and roadmap information disclosed orally, visually, or in writing, whether or not marked confidential. Oral disclosures need not be reduced to writing to remain protected.

                        2. OBLIGATIONS & SECURITY
                        Receiving Party shall protect Confidential Information using "reasonable security measures" and restrict access to personnel with a need to know who are bound by written obligations at least as protective as this Agreement.

                        3. EXCEPTIONS
                        Confidentiality obligations do not apply to information that becomes publicly available through no fault of Receiving Party. No explicit carve-out is stated for information independently developed without use of Confidential Information or required to be disclosed by court order.

                        4. TERM & SURVIVAL
                        This Agreement remains in effect for one (1) year, and confidentiality obligations survive termination for three (3) years, except trade secrets which survive indefinitely.

                        5. REMEDIES
                        Disclosing Party is entitled to immediate injunctive relief without posting bond. Governing law is specified as the State of Delaware, while venue is omitted.
                        """
                ),
                buildContract(
                        "Cloud Infrastructure & Hosting SLA",
                        "Apex FinTech Holdings",
                        ContractStatus.DRAFT,
                        owner,
                        null,
                        null,
                        today.plusDays(90),
                        today.plusDays(180),
                        "SF-9104",
                        "Salesforce",
                        new BigDecimal("420000.00"),
                        """
                        1. AVAILABILITY COMMITMENT
                        Vendor warrants 99.95% monthly uptime for production hosting environments, measured at calendar month-end excluding scheduled maintenance windows. Scheduled maintenance requires no fixed advance notice or maximum duration limit.

                        2. PAYMENT & INVOICING
                        Customer shall pay $35,000 per month billed quarterly in advance on Net 45 terms. Late payments incur a 2% monthly administrative fee and Vendor may suspend access immediately upon five (5) days of delinquency without notice to Customer's security team.

                        3. SERVICE CREDITS
                        If monthly uptime falls below 99.95%, Customer may claim a credit equal to 5% of monthly fees, capped at 10% of one month's fee per quarter. Service credits constitute Customer's sole and exclusive remedy for service interruptions.

                        4. DISASTER RECOVERY
                        Vendor maintains multi-region backups; however, Recovery Time Objective (RTO) and Recovery Point Objective (RPO) targets remain "TBD upon onboarding" and are excluded from SLA credit calculations.

                        5. TERMINATION NOTICE
                        Either party may elect not to renew by giving forty-five (45) days' written notice prior to expiration. Early termination for convenience by Customer requires payment of 100% of remaining committed fees.
                        """
                ),
                buildContract(
                        "Enterprise Consulting & Implementation SOW",
                        "Meridian Retail Group",
                        ContractStatus.REJECTED,
                        owner,
                        owner,
                        "Rejected due to asymmetric termination notice and ambiguous IP ownership.",
                        today.plusDays(12),
                        today.plusDays(45),
                        "HS-5530",
                        "HubSpot",
                        new BigDecimal("145000.00"),
                        """
                        1. SERVICES & DELIVERABLES
                        Consultant will configure workflows, migrate legacy contract archives, and deliver custom integration scripts. Acceptance criteria and sign-off timelines for milestones are omitted and deferred to "mutual email confirmation."

                        2. FEES & EXPENSES
                        Fixed fee of $145,000 payable in three installments on Net 60 terms. Travel and lodging expenses are pass-through with no pre-approval cap.

                        3. INTELLECTUAL PROPERTY
                        All custom integration scripts and templates created during the engagement remain the sole property of Consultant until final invoice payment clears, after which Client receives a non-exclusive internal license only.

                        4. TERMINATION
                        Consultant may terminate this SOW for convenience upon five (5) business days' written notice. Client may terminate for convenience only upon forty-five (45) days' written notice plus a 20% early-cancellation fee.

                        5. LIABILITY CAP
                        Consultant's total liability under this SOW shall not exceed $25,000 regardless of the cause of action, including gross negligence or data loss.
                        """
                ),
                buildContract(
                        "Global Data Processing Addendum (GDPR & CCPA)",
                        "Helios BioLabs GmbH",
                        ContractStatus.APPROVED,
                        owner,
                        owner,
                        "Approved by Legal; monitor upcoming annual subprocessor review.",
                        today.plusDays(28),
                        today.plusDays(395),
                        "PD-2049",
                        "Pipedrive",
                        new BigDecimal("310000.00"),
                        """
                        1. SCOPE & ROLES
                        Processor processes Personal Data solely on Controller's documented instructions in connection with the underlying Subscription Agreement dated prior to the effective date of this Addendum (exact reference date left blank).

                        2. SUBPROCESSORS
                        Controller grants general written authorization for Processor to engage subprocessors listed in Schedule 1. Processor shall provide ten (10) days' notice of new subprocessors; failure to object within ten days constitutes deemed approval.

                        3. SECURITY INCIDENT NOTIFICATION
                        Processor shall notify Controller of a confirmed Personal Data Breach "within a reasonable time not to exceed 72 hours after internal confirmation," rather than upon becoming aware of the incident.

                        4. CROSS-BORDER TRANSFERS & AUDITS
                        Transfers outside the EEA rely on the 2021 EU Standard Contractual Clauses (Module Two). Controller may conduct security audits at Controller's expense, with no annual cap on audit frequency or scope restrictions specified.

                        5. DATA RETURN & DELETION
                        Upon termination, Processor will delete or return Personal Data within ninety (90) days unless applicable law requires retention.
                        """
                )
        );

        contractRepository.saveAll(demoContracts);
        ensureInitialVersions();
        long totalCount = contractRepository.count();
        log.info("Seeded {} demo contracts for ClauseFlow. Total contracts in database: {}", demoContracts.size(), totalCount);
    }

    private void ensureInitialVersions() {
        List<Contract> allContracts = contractRepository.findAll();
        int backfilled = 0;
        for (Contract contract : allContracts) {
            if (contractVersionRepository.findByContractIdOrderByVersionNumberDesc(contract.getId()).isEmpty()) {
                String creatorEmail = contract.getCreatedBy() != null
                        ? contract.getCreatedBy().getEmail()
                        : adminEmail.trim().toLowerCase();
                contractVersionRepository.save(new ContractVersion(
                        contract,
                        1,
                        contract.getTitle(),
                        contract.getClientName(),
                        contract.getContent(),
                        creatorEmail
                ));
                backfilled++;
            }
        }
        if (backfilled > 0) {
            log.info("Backfilled initial v1 snapshots for {} existing contracts.", backfilled);
        }
    }

    private Contract buildContract(
            String title,
            String clientName,
            ContractStatus status,
            User createdBy,
            User reviewedBy,
            String reviewComment,
            LocalDate renewalDate,
            LocalDate expiryDate,
            String crmDealId,
            String crmSource,
            BigDecimal dealValue,
            String content
    ) {
        Contract contract = new Contract();
        contract.setTitle(title);
        contract.setClientName(clientName);
        contract.setStatus(status);
        contract.setCreatedBy(createdBy);
        contract.setReviewedBy(reviewedBy);
        contract.setReviewComment(reviewComment);
        contract.setRenewalDate(renewalDate);
        contract.setExpiryDate(expiryDate);
        contract.setCrmDealId(crmDealId);
        contract.setCrmSource(crmSource);
        contract.setDealValue(dealValue);
        contract.setContent(content.stripIndent().trim());
        return contract;
    }
}
