package com.clauseflow.backend.controller;

import com.clauseflow.backend.dto.AiAnalysisResponse;
import com.clauseflow.backend.dto.ContractRiskDtos.AnalyzedClause;
import com.clauseflow.backend.dto.ContractRiskDtos.ContractRiskAnalysisResponse;
import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.User;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.UserRepository;
import com.clauseflow.backend.service.AiService;
import com.clauseflow.backend.service.ContractRiskService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/contracts/{id}/ai")
public class AiController {

    private static final Logger log = LoggerFactory.getLogger(AiController.class);

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;
    private final AiService aiService;
    private final ContractRiskService contractRiskService;

    public AiController(
            ContractRepository contractRepository,
            UserRepository userRepository,
            AiService aiService,
            ContractRiskService contractRiskService
    ) {
        this.contractRepository = contractRepository;
        this.userRepository = userRepository;
        this.aiService = aiService;
        this.contractRiskService = contractRiskService;
    }

    @PostMapping("/summary")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<AiAnalysisResponse> summarizeContract(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return analyzeContract(id, authentication, "SUMMARY", this::buildSummaryPrompt);
    }

    @PostMapping("/risk-analysis")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<AiAnalysisResponse> analyzeContractRisk(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return analyzeContract(id, authentication, "RISK_ANALYSIS", this::buildRiskAnalysisPrompt);
    }

    @PostMapping("/redline-suggestions")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<AiAnalysisResponse> suggestRedlines(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return analyzeContract(id, authentication, "REDLINE_SUGGESTIONS", this::buildRedlineSuggestionsPrompt);
    }

    private ResponseEntity<AiAnalysisResponse> analyzeContract(
            Long id,
            Authentication authentication,
            String feature,
            Function<Contract, String> promptBuilder
    ) {
        Contract contract = findContractAndCheckAccess(id, authentication);
        String prompt = promptBuilder.apply(contract);

        try {
            String result = aiService.generateText(prompt);
            log.info("AI endpoint {} for contract {} served by AI Engine", feature, contract.getId());
            return ResponseEntity.ok(new AiAnalysisResponse(contract.getId(), feature, result));
        } catch (Exception ex) {
            log.warn("AI endpoint {} for contract {} unavailable ({}). Serving standard analyzer.",
                    feature, contract.getId(), ex.getMessage());
            String standardResult = buildRuleBasedFallback(contract, feature);
            return ResponseEntity.ok(new AiAnalysisResponse(contract.getId(), feature, standardResult));
        }
    }

    private String buildRuleBasedFallback(Contract contract, String feature) {
        ContractRiskAnalysisResponse analysis = contractRiskService.analyzeContract(contract, false, false);
        List<AnalyzedClause> clauses = analysis.clauses();

        if ("SUMMARY".equals(feature)) {
            String renewal = contract.getRenewalDate() != null ? contract.getRenewalDate().toString() : "Not specified";
            String expiry = contract.getExpiryDate() != null ? contract.getExpiryDate().toString() : "Not specified";
            String dealValue = contract.getDealValue() != null ? "$" + contract.getDealValue().toPlainString() : "Not specified";
            String keyClauses = clauses.stream()
                    .limit(4)
                    .map(c -> "- [" + c.risk() + "] " + c.title() + ": " + c.plainExplanation())
                    .collect(Collectors.joining("\n"));
            if (keyClauses.isBlank()) {
                keyClauses = "- No automated clause triggers detected.";
            }

            return """
                    [ClauseFlow Standard Summary — AI Engine unavailable]

                    ### Key Obligations & Flagged Clauses
                    %s

                    ### Commercial Terms
                    - Counterparty: %s
                    - Deal Value: %s
                    - Status: %s

                    ### Renewal / Expiry
                    - Renewal Date: %s
                    - Expiry Date: %s

                    ### Overall Risk Assessment
                    - Overall Risk Score: %d / 100 (%d High, %d Medium, %d Low)
                    """.formatted(
                    keyClauses,
                    contract.getClientName(),
                    dealValue,
                    contract.getStatus(),
                    renewal,
                    expiry,
                    analysis.overallRiskScore(),
                    analysis.highRiskCount(),
                    analysis.mediumRiskCount(),
                    analysis.lowRiskCount()
            ).trim();
        }

        if ("RISK_ANALYSIS".equals(feature)) {
            String clauseBullets = clauses.stream()
                    .map(c -> "- **[" + c.risk().toUpperCase() + "] " + c.title() + " (" + c.section() + ")**: " + c.reason())
                    .collect(Collectors.joining("\n"));
            if (clauseBullets.isBlank()) {
                clauseBullets = "- No risk clauses triggered against standard rules.";
            }

            return """
                    [ClauseFlow Standard Risk Analysis — AI Engine unavailable]

                    ### Overall Risk Score: %d / 100
                    - High Risk: %d | Medium Risk: %d | Low Risk: %d

                    ### High / Medium / Low Risk Clauses
                    %s

                    ### Recommended Next Actions
                    - Prioritize Legal review for all High-risk clauses before moving to Approved/Executed.
                    - Negotiate explicit liability caps, mutual negligence carve-outs, and balanced termination notice windows.
                    """.formatted(
                    analysis.overallRiskScore(),
                    analysis.highRiskCount(),
                    analysis.mediumRiskCount(),
                    analysis.lowRiskCount(),
                    clauseBullets
            ).trim();
        }

        // REDLINE_SUGGESTIONS fallback
        String suggestions = clauses.stream()
                .filter(c -> "High".equalsIgnoreCase(c.risk()) || "Medium".equalsIgnoreCase(c.risk()))
                .map(c -> """
                        - **Original / Problematic Clause (%s)**: %s
                          - **Suggested Redline**: Revise "%s" to cap aggregate liability at 12 months' fees paid, exclude counterparty negligence from indemnification, or standardize notice/late fees to Net-30 / 30 days.
                          - **Rationale**: %s
                          - **Priority**: %s
                        """.formatted(c.section(), c.text(), c.title(), c.reason(), c.risk()))
                .collect(Collectors.joining("\n"));

        if (suggestions.isBlank()) {
            suggestions = "- No High or Medium risk clauses flagged requiring immediate redlines.";
        }

        return """
                [ClauseFlow Standard Redline Suggestions — AI Engine unavailable]

                %s
                """.formatted(suggestions).trim();
    }

    private String buildSummaryPrompt(Contract contract) {
        return """
                You are a senior commercial contract analyst. Summarize the following contract in clear, plain English using concise bullet points organized under these exact four headings:
                - Key Obligations
                - Payment Terms
                - Renewal/Expiry
                - Overall Summary

                %s
                """.formatted(formatContractDetails(contract));
    }

    private String buildRiskAnalysisPrompt(Contract contract) {
        return """
                You are a senior legal contract analyst. Review the following contract text and metadata (including title, counterparty, status, renewal/expiry dates, and any payment or deal terms) and provide a structured risk assessment organized under these exact three headings:
                - High / Medium / Low Risk Clauses (bullet points explaining each identified risk, its severity, and why it matters)
                - Missing Protections / Ambiguities (e.g., undefined payment triggers, missing SLAs, liability caps, termination gaps, or conflicting dates)
                - Recommended Next Actions (concrete steps to take before signing)

                %s
                """.formatted(formatContractDetails(contract));
    }

    private String buildRedlineSuggestionsPrompt(Contract contract) {
        return """
                You are a senior commercial contract attorney. Review the following contract text and metadata (including title, counterparty, status, renewal/expiry dates, and payment or deal terms) and provide actionable redline suggestions.

                For each suggested redline, structure it clearly with these exact four fields:
                - Original / Problematic Clause (quote or summarize the specific gap or risky term)
                - Suggested Redline (exact proposed wording ready to paste into the contract)
                - Rationale (one concise sentence explaining why the change protects the company)
                - Priority (High, Medium, or Low)

                %s
                """.formatted(formatContractDetails(contract));
    }

    private String formatContractDetails(Contract contract) {
        String renewal = contract.getRenewalDate() != null ? contract.getRenewalDate().toString() : "Not specified";
        String expiry = contract.getExpiryDate() != null ? contract.getExpiryDate().toString() : "Not specified";
        String dealValue = contract.getDealValue() != null ? contract.getDealValue().toPlainString() : "Not specified";

        return """
                Contract Metadata:
                - Title: %s
                - Counterparty / Client: %s
                - Status: %s
                - Renewal Date: %s
                - Expiry Date: %s
                - Deal Value: %s

                Contract Text:
                %s
                """.formatted(
                contract.getTitle(),
                contract.getClientName(),
                contract.getStatus(),
                renewal,
                expiry,
                dealValue,
                contract.getContent()
        );
    }

    private Contract findContractAndCheckAccess(Long id, Authentication authentication) {
        Contract contract = contractRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Contract not found."));

        boolean isPrivileged = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_LEGAL"));

        if (!isPrivileged) {
            User currentUser = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
            if (!contract.getCreatedBy().getId().equals(currentUser.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You do not have access to analyze this contract."
                );
            }
        }

        return contract;
    }
}
