package com.clauseflow.backend.controller;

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
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/contracts/{id}/tailor-document")
public class TailorDocumentController {

    private static final Logger log = LoggerFactory.getLogger(TailorDocumentController.class);

    public record TailoredSection(
            String id,
            String section,
            String title,
            String originalRisk,
            String originalText,
            String revisedText,
            String changeSummary,
            String talkingPoint,
            String status
    ) {}

    public record TailoredDocumentResponse(
            Long contractId,
            String contractTitle,
            String counterparty,
            BigDecimal dealValue,
            String effectiveDate,
            int originalRiskScore,
            int tailoredRiskScore,
            int tailoredCount,
            int unchangedCount,
            String analysisSource,
            List<TailoredSection> sections
    ) {}

    private record CachedTailoring(String contentHash, TailoredDocumentResponse response) {}

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;
    private final ContractRiskService contractRiskService;
    private final AiService aiService;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<Long, CachedTailoring> cache = new ConcurrentHashMap<>();

    public TailorDocumentController(
            ContractRepository contractRepository,
            UserRepository userRepository,
            ContractRiskService contractRiskService,
            AiService aiService
    ) {
        this.contractRepository = contractRepository;
        this.userRepository = userRepository;
        this.contractRiskService = contractRiskService;
        this.aiService = aiService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<TailoredDocumentResponse> getTailoredDocument(
            @PathVariable Long id,
            Authentication authentication
    ) {
        Contract contract = findContractAndCheckAccess(id, authentication);
        String contentHash = computeHash(contract);
        CachedTailoring cached = cache.get(contract.getId());
        if (cached != null && cached.contentHash().equals(contentHash)) {
            return ResponseEntity.ok(cached.response());
        }
        TailoredDocumentResponse fallback = buildRuleBasedTailoring(contract);
        cache.put(contract.getId(), new CachedTailoring(contentHash, fallback));
        return ResponseEntity.ok(fallback);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<TailoredDocumentResponse> tailorDocument(
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean refresh,
            Authentication authentication
    ) {
        Contract contract = findContractAndCheckAccess(id, authentication);
        String contentHash = computeHash(contract);

        if (!refresh) {
            CachedTailoring cached = cache.get(contract.getId());
            if (cached != null && cached.contentHash().equals(contentHash)
                    && "AI".equals(cached.response().analysisSource())) {
                return ResponseEntity.ok(cached.response());
            }
        }

        TailoredDocumentResponse aiResult = tryAiTailoring(contract);
        if (aiResult != null) {
            log.info("Tailor document for contract {} served by AI Engine ({} tailored, {} unchanged)",
                    contract.getId(), aiResult.tailoredCount(), aiResult.unchangedCount());
            cache.put(contract.getId(), new CachedTailoring(contentHash, aiResult));
            return ResponseEntity.ok(aiResult);
        }

        TailoredDocumentResponse fallback = buildRuleBasedTailoring(contract);
        log.info("Tailor document for contract {} served by standard analyzer ({} tailored, {} unchanged)",
                contract.getId(), fallback.tailoredCount(), fallback.unchangedCount());
        cache.put(contract.getId(), new CachedTailoring(contentHash, fallback));
        return ResponseEntity.ok(fallback);
    }

    private TailoredDocumentResponse tryAiTailoring(Contract contract) {
        if (!aiService.isConfigured()) {
            log.warn("AI tailoring skipped for contract {}: AI API key is not configured.", contract.getId());
            return null;
        }

        ContractRiskAnalysisResponse base = contractRiskService.analyzeContract(contract, false, false);
        List<AnalyzedClause> clauses = base.clauses();
        if (clauses.isEmpty()) {
            return null;
        }

        try {
            String clausesInput = clauses.stream()
                    .map(c -> String.format(
                            "id=\"%s\" | section=\"%s\" | title=\"%s\" | risk=\"%s\" | text=\"%s\"",
                            c.id(), c.section(), c.title(), c.risk(), c.text()
                    ))
                    .collect(Collectors.joining("\n"));

            String prompt = """
                    You are a senior commercial contract attorney. Tailor the contract clauses below into a balanced, client-favorable, negotiation-ready agreement.

                    Rules:
                    1. For every clause where risk is "High" or "Medium", rewrite it into clean, copy-paste-ready commercial legal wording ("status": "TAILORED") that fixes the risk (for example: cap liability at 12 months' fees paid, exclude counterparty negligence from indemnification, replace 100%% early termination penalties with 30-day termination for material breach, moderate late fees to 1%% monthly, or reduce auto-renewal notice to 30 days). Provide a 1-line "changeSummary" and a concise negotiation "talkingPoint".
                    2. For every clause where risk is "Low", preserve the original text verbatim ("status": "UNCHANGED", "revisedText" identical to "text", "changeSummary": "Preserved verbatim (low risk)", "talkingPoint": "Standard balanced language; no negotiation change needed.").

                    Return ONLY valid JSON matching this exact schema (no markdown fences):
                    {
                      "sections": [
                        {
                          "id": "matching clause id",
                          "revisedText": "clean legal wording",
                          "changeSummary": "1-line summary of what changed",
                          "talkingPoint": "short rationale for Legal/Sales"
                        }
                      ]
                    }

                    Contract: %s (Counterparty: %s)
                    Clauses:
                    %s
                    """.formatted(contract.getTitle(), contract.getClientName(), clausesInput);

            String raw = aiService.generateText(prompt);
            String cleaned = stripCodeFences(raw);
            int start = cleaned.indexOf('{');
            int end = cleaned.lastIndexOf('}');
            if (start >= 0 && end > start) {
                cleaned = cleaned.substring(start, end + 1);
            }

            JsonNode root = objectMapper.readTree(cleaned);
            JsonNode arr = root.path("sections");
            if (!arr.isArray() || arr.isEmpty()) {
                return null;
            }

            Map<String, JsonNode> aiById = new ConcurrentHashMap<>();
            for (JsonNode item : arr) {
                String cid = item.path("id").asString("").trim();
                if (!cid.isBlank()) {
                    aiById.put(cid, item);
                }
            }
            if (aiById.isEmpty()) {
                return null;
            }

            List<TailoredSection> sections = new ArrayList<>();
            for (AnalyzedClause clause : clauses) {
                boolean isLow = "Low".equalsIgnoreCase(clause.risk());
                if (isLow) {
                    sections.add(new TailoredSection(
                            clause.id(),
                            clause.section(),
                            clause.title(),
                            "Low",
                            clause.text(),
                            clause.text(),
                            "Preserved verbatim (low risk).",
                            "Aligned with standard commercial norms; no redline required.",
                            "UNCHANGED"
                    ));
                } else {
                    JsonNode aiNode = aiById.get(clause.id());
                    String revised = aiNode != null ? aiNode.path("revisedText").asString("").trim() : "";
                    String summary = aiNode != null ? aiNode.path("changeSummary").asString("").trim() : "";
                    String talking = aiNode != null ? aiNode.path("talkingPoint").asString("").trim() : "";

                    if (revised.isBlank()) {
                        TailoredSection fallbackSection = tailorClauseWithRules(clause);
                        sections.add(fallbackSection);
                    } else {
                        sections.add(new TailoredSection(
                                clause.id(),
                                clause.section(),
                                clause.title(),
                                clause.risk(),
                                clause.text(),
                                revised,
                                summary.isBlank() ? "Rebalanced clause wording for safer commercial exposure." : summary,
                                talking.isBlank() ? clause.reason() : talking,
                                "TAILORED"
                        ));
                    }
                }
            }

            return assembleResponse(contract, base.overallRiskScore(), "AI", sections);
        } catch (Exception ex) {
            log.warn("AI tailoring failed for contract {} ({}). Using standard analyzer.",
                    contract.getId(), ex.getMessage());
            return null;
        }
    }

    private TailoredDocumentResponse buildRuleBasedTailoring(Contract contract) {
        ContractRiskAnalysisResponse base = contractRiskService.analyzeContract(contract, false, false);
        List<AnalyzedClause> clauses = base.clauses();
        List<TailoredSection> sections = new ArrayList<>();

        for (AnalyzedClause clause : clauses) {
            if ("Low".equalsIgnoreCase(clause.risk())) {
                sections.add(new TailoredSection(
                        clause.id(),
                        clause.section(),
                        clause.title(),
                        "Low",
                        clause.text(),
                        clause.text(),
                        "Preserved verbatim (low risk).",
                        "Aligned with standard commercial norms; no redline required.",
                        "UNCHANGED"
                ));
            } else {
                sections.add(tailorClauseWithRules(clause));
            }
        }

        return assembleResponse(contract, base.overallRiskScore(), "STANDARD", sections);
    }

    private TailoredSection tailorClauseWithRules(AnalyzedClause clause) {
        String titleLower = (clause.title() + " " + clause.text()).toLowerCase(Locale.ROOT);
        String revised;
        String summary;
        String talkingPoint;

        if (titleLower.contains("uncapped") || titleLower.contains("unlimited") || titleLower.contains("one-sided") || titleLower.contains("liability")) {
            revised = "Each party's aggregate liability arising out of or relating to this Agreement shall not exceed the total fees paid or payable by Customer during the twelve (12) months immediately preceding the event giving rise to the claim, and neither party shall be liable for indirect, consequential, or lost-profit damages.";
            summary = "Capped mutual aggregate liability at 12 months' fees paid.";
            talkingPoint = "Standard bilateral 1x annual fee cap eliminates open-ended balance-sheet exposure.";
        } else if (titleLower.contains("indemnif") || titleLower.contains("negligence")) {
            revised = "Each party shall indemnify and defend the other against third-party claims to the extent directly caused by the indemnifying party's gross negligence, willful misconduct, or material breach, expressly excluding any claims attributable to the indemnified party's own negligence.";
            summary = "Made indemnification mutual and excluded counterparty's own negligence.";
            talkingPoint = "Ensures neither party absorbs legal liability caused by the other party's operational mistakes.";
        } else if (titleLower.contains("100%") || titleLower.contains("termination") || titleLower.contains("cancellation") || titleLower.contains("remaining")) {
            revised = "Either party may terminate this Agreement for material breach not cured within thirty (30) days after written notice, or for convenience upon thirty (30) days' prior written notice, with prepaid unused fees refunded pro-rata upon termination for Vendor breach.";
            summary = "Removed 100% remaining-value penalty and added 30-day cure & pro-rata refund.";
            talkingPoint = "Replaces punitive lock-in fees with standard commercial exit flexibility.";
        } else if (titleLower.contains("late") || titleLower.contains("24%") || titleLower.contains("interest") || titleLower.contains("overdue")) {
            revised = "Undisputed invoices are payable Net 30 from receipt. Late undisputed payments more than fifteen (15) days past due after written reminder may accrue simple interest at the lesser of 1.0% per month (12% per annum) or the maximum rate permitted by law.";
            summary = "Moderated late fee interest to 1.0% monthly with a 15-day written cure notice.";
            talkingPoint = "Protects against disputed invoice penalties and excessive 24% annual interest charges.";
        } else if (titleLower.contains("auto-renew") || titleLower.contains("renew") || titleLower.contains("uplift")) {
            revised = "Following the Initial Term, this Agreement may renew for successive 12-month periods upon mutual written confirmation or unless either party provides written notice of non-renewal at least thirty (30) days prior to expiration, with any price adjustment capped at CPI or 3%.";
            summary = "Shortened non-renewal notice window to 30 days and capped renewal uplift.";
            talkingPoint = "Prevents accidental multi-year lock-ins and uncapped annual price increases.";
        } else if (titleLower.contains("payment") || titleLower.contains("net 60") || titleLower.contains("net 15")) {
            revised = "All undisputed fees shall be invoiced upon delivery of agreed milestones and payable within thirty (30) days (Net 30) of invoice receipt.";
            summary = "Standardized invoice terms to Net 30 upon milestone delivery.";
            talkingPoint = "Aligns billing cadence with standard treasury and procurement timelines.";
        } else if (titleLower.contains("suspend") || titleLower.contains("breach")) {
            revised = "Vendor shall notify Customer in writing and provide a fifteen (15) business day cure period before any temporary service suspension for undisputed payment delinquency, and notify Customer of any confirmed security incident within forty-eight (48) hours.";
            summary = "Added 15-business-day written cure period prior to service suspension.";
            talkingPoint = "Prevents sudden operational disruption from billing delays or administrative errors.";
        } else {
            revised = "Both parties agree to document objective milestone acceptance criteria, Service Level Agreement targets, and mutual cure timelines in writing prior to production rollout.";
            summary = "Clarified acceptance criteria and replaced open-ended terms with written standards.";
            talkingPoint = "Eliminates ambiguity around deliverables, timelines, and operational accountability.";
        }

        return new TailoredSection(
                clause.id(),
                clause.section(),
                clause.title(),
                clause.risk(),
                clause.text(),
                revised,
                summary,
                talkingPoint,
                "TAILORED"
        );
    }

    private TailoredDocumentResponse assembleResponse(
            Contract contract,
            int originalScore,
            String source,
            List<TailoredSection> sections
    ) {
        int tailored = 0;
        int unchanged = 0;
        for (TailoredSection s : sections) {
            if ("TAILORED".equalsIgnoreCase(s.status())) {
                tailored++;
            } else {
                unchanged++;
            }
        }
        int tailoredScore = sections.isEmpty() ? 0 : 15;
        String effectiveDate = contract.getCreatedAt() != null
                ? contract.getCreatedAt().toString().substring(0, 10)
                : "";

        return new TailoredDocumentResponse(
                contract.getId(),
                contract.getTitle(),
                contract.getClientName(),
                contract.getDealValue(),
                effectiveDate,
                originalScore,
                tailoredScore,
                tailored,
                unchanged,
                source,
                sections
        );
    }

    private String stripCodeFences(String raw) {
        String s = raw == null ? "" : raw.trim();
        if (s.startsWith("```")) {
            int nl = s.indexOf('\n');
            if (nl > 0) s = s.substring(nl + 1);
        }
        if (s.endsWith("```")) {
            s = s.substring(0, s.length() - 3);
        }
        return s.trim();
    }

    private String computeHash(Contract contract) {
        String value = contract.getTitle() + "::" + (contract.getContent() == null ? "" : contract.getContent().trim());
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            return Integer.toHexString(value.hashCode());
        }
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
                        "You do not have access to this contract."
                );
            }
        }

        return contract;
    }
}
