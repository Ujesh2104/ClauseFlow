package com.clauseflow.backend.controller;

import com.clauseflow.backend.dto.ContractRiskDtos.AnalyzedClause;
import com.clauseflow.backend.dto.ContractRiskDtos.ContractRiskAnalysisResponse;
import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.User;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.UserRepository;
import com.clauseflow.backend.service.AiService;
import com.clauseflow.backend.service.ContractRiskService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/contracts/{id}/ask")
public class AskClauseController {

    private static final Logger log = LoggerFactory.getLogger(AskClauseController.class);
    private static final Pattern SECTION_REF_PATTERN = Pattern.compile(
            "\\b((?:Section|Article|Clause)\\s+\\d+(?:\\.\\d+)?)",
            Pattern.CASE_INSENSITIVE
    );

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;
    private final AiService aiService;
    private final ContractRiskService contractRiskService;

    public AskClauseController(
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

    public record ChatTurn(String role, String content) {}

    public record AskRequest(
            @NotBlank(message = "Message is required.")
            String message,
            List<ChatTurn> history
    ) {}

    public record AskResponse(
            String reply,
            List<String> citations,
            String analysisSource
    ) {}

    @PostMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<AskResponse> askContract(
            @PathVariable Long id,
            @Valid @RequestBody AskRequest request,
            Authentication authentication
    ) {
        Contract contract = findContractAndCheckAccess(id, authentication);
        String userMessage = request.message().trim();

        ContractRiskAnalysisResponse ruleAnalysis = contractRiskService.analyzeContract(contract, false, false);
        List<AnalyzedClause> clauses = ruleAnalysis.clauses();

        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", buildSystemPrompt(contract, clauses)));

        if (request.history() != null && !request.history().isEmpty()) {
            int start = Math.max(0, request.history().size() - 20);
            for (int i = start; i < request.history().size(); i++) {
                ChatTurn turn = request.history().get(i);
                if (turn == null || turn.content() == null || turn.content().isBlank()) {
                    continue;
                }
                String normalizedRole = "assistant".equalsIgnoreCase(turn.role()) ? "assistant" : "user";
                messages.add(Map.of("role", normalizedRole, "content", turn.content().trim()));
            }
        }
        messages.add(Map.of("role", "user", "content", userMessage));

        try {
            String reply = aiService.chatCompletion(messages);
            List<String> citations = extractCitations(reply, clauses);
            log.info("AskClause for contract {} served by AI Engine (citations={})", contract.getId(), citations.size());
            return ResponseEntity.ok(new AskResponse(reply, citations, "AI"));
        } catch (Exception ex) {
            log.warn("AskClause for contract {} unavailable ({}). Returning standard response.",
                    contract.getId(), ex.getMessage());
            AskResponse standardReply = buildRuleBasedFallback(userMessage, contract, clauses);
            return ResponseEntity.ok(standardReply);
        }
    }

    private String buildSystemPrompt(Contract contract, List<AnalyzedClause> clauses) {
        String type = inferContractType(contract.getTitle());
        String renewal = contract.getRenewalDate() != null ? contract.getRenewalDate().toString() : "Not specified";
        String expiry = contract.getExpiryDate() != null ? contract.getExpiryDate().toString() : "Not specified";
        String dealValue = contract.getDealValue() != null ? "$" + contract.getDealValue().toPlainString() : "Not specified";

        String clauseSummary = clauses.stream()
                .map(c -> "- " + c.section() + " (" + c.title() + " · " + c.risk() + " risk): " + c.text())
                .collect(Collectors.joining("\n"));

        if (clauseSummary.isBlank()) {
            clauseSummary = "No pre-indexed sections.";
        }

        return """
                You are AskClause, a helpful AI contract assistant inside ClauseFlow. Have natural, friendly conversations (respond warmly to greetings, follow-ups, and general questions). When answering about the selected contract, ground every answer in the contract text below and cite exact section/clause names. If something is missing from the contract, say so clearly and suggest what to check next.

                Selected Contract Context:
                - Title: %s
                - Type: %s
                - Counterparty / Client: %s
                - Status: %s
                - Renewal Date: %s
                - Expiry Date: %s
                - Deal Value: %s

                Extracted Clauses & Sections:
                %s

                Full Contract Text:
                %s
                """.formatted(
                contract.getTitle(),
                type,
                contract.getClientName(),
                contract.getStatus(),
                renewal,
                expiry,
                dealValue,
                clauseSummary,
                contract.getContent()
        );
    }

    private List<String> extractCitations(String reply, List<AnalyzedClause> clauses) {
        Set<String> citations = new LinkedHashSet<>();

        Matcher sectionMatcher = SECTION_REF_PATTERN.matcher(reply);
        while (sectionMatcher.find()) {
            citations.add(sectionMatcher.group(1).trim());
        }

        String replyLower = reply.toLowerCase(Locale.ROOT);
        for (AnalyzedClause clause : clauses) {
            String sectionLower = clause.section().toLowerCase(Locale.ROOT);
            String titleLower = clause.title().toLowerCase(Locale.ROOT);
            if ((!sectionLower.isBlank() && replyLower.contains(sectionLower))
                    || (!titleLower.isBlank() && replyLower.contains(titleLower))) {
                citations.add(clause.section() + " · " + clause.title());
            }
        }

        return new ArrayList<>(citations);
    }

    private AskResponse buildRuleBasedFallback(String userMessage, Contract contract, List<AnalyzedClause> clauses) {
        String lower = userMessage.toLowerCase(Locale.ROOT);

        // Conversational greetings
        if (lower.matches("^(hi|hello|hey|good morning|good afternoon|good evening|yo)[!.,\\s]*$")) {
            return new AskResponse(
                    "Hi! I'm AskClause, ClauseFlow's contract assistant. "
                            + "Ask me about \"" + contract.getTitle() + "\"—such as liability caps, payment terms, termination penalties, renewal dates, or high-risk clauses.",
                    List.of(),
                    "STANDARD"
            );
        }

        if (lower.contains("thank")) {
            return new AskResponse(
                    "You're welcome! Let me know if you'd like to inspect any other section of \"" + contract.getTitle() + "\".",
                    List.of(),
                    "STANDARD"
            );
        }

        // Metadata lookups
        if (lower.contains("expir") || lower.contains("renew") || lower.contains("end date")) {
            String renewal = contract.getRenewalDate() != null ? contract.getRenewalDate().toString() : "Not specified";
            String expiry = contract.getExpiryDate() != null ? contract.getExpiryDate().toString() : "Not specified";
            return new AskResponse(
                    contract.getTitle() + " has a renewal date of " + renewal + " and an expiry date of " + expiry + ".",
                    List.of("Contract Metadata · Dates"),
                    "STANDARD"
            );
        }

        if (lower.contains("counterparty") || lower.contains("client") || lower.contains("vendor")) {
            return new AskResponse(
                    "The counterparty on \"" + contract.getTitle() + "\" is " + contract.getClientName() + ".",
                    List.of("Contract Metadata · Counterparty"),
                    "STANDARD"
            );
        }

        if (lower.contains("value") || lower.contains("worth") || lower.contains("price") || lower.contains("amount")) {
            String dealValue = contract.getDealValue() != null
                    ? "$" + contract.getDealValue().toPlainString()
                    : "Not specified";
            return new AskResponse(
                    "The recorded deal value for \"" + contract.getTitle() + "\" is " + dealValue + ".",
                    List.of("Contract Metadata · Deal Value"),
                    "STANDARD"
            );
        }

        if (lower.contains("high risk") || lower.contains("risky") || lower.contains("risks")) {
            List<AnalyzedClause> highClauses = clauses.stream()
                    .filter(c -> "High".equalsIgnoreCase(c.risk()))
                    .toList();
            if (!highClauses.isEmpty()) {
                String summary = highClauses.stream()
                        .map(c -> "• " + c.section() + " (" + c.title() + "): " + c.reason())
                        .collect(Collectors.joining("\n"));
                List<String> citations = highClauses.stream()
                        .map(c -> c.section() + " · " + c.title())
                        .toList();
                return new AskResponse(
                        "High-risk clauses detected in \"" + contract.getTitle() + "\":\n" + summary,
                        citations,
                        "STANDARD"
                );
            }
        }

        // Keyword matching against analyzed clauses
        String[] words = lower.replaceAll("[^a-z0-9\\s]", " ").split("\\s+");
        AnalyzedClause bestClause = null;
        int bestScore = 0;

        for (AnalyzedClause clause : clauses) {
            String haystack = (clause.title() + " " + clause.text() + " " + String.join(" ", clause.keywords())).toLowerCase(Locale.ROOT);
            int score = 0;
            for (String w : words) {
                if (w.length() < 3) continue;
                if (clause.keywords().stream().anyMatch(kw -> kw.contains(w) || w.contains(kw))) {
                    score += 3;
                } else if (clause.title().toLowerCase(Locale.ROOT).contains(w)) {
                    score += 2;
                } else if (haystack.contains(w)) {
                    score += 1;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestClause = clause;
            }
        }

        if (bestClause != null && bestScore >= 2) {
            return new AskResponse(
                    bestClause.title() + " (" + bestClause.section() + "): " + bestClause.text() + "\n\nAssessment: " + bestClause.reason(),
                    List.of(bestClause.section() + " · " + bestClause.title()),
                    "STANDARD"
            );
        }

        return new AskResponse(
                "I couldn't find an exact clause match in \"" + contract.getTitle() + "\". "
                        + "Try asking specifically about liability, indemnification, payment terms, termination, or renewal dates.",
                List.of(),
                "STANDARD"
        );
    }

    private String inferContractType(String title) {
        if (title == null) return "MSA";
        String lower = title.toLowerCase(Locale.ROOT);
        if (lower.contains("nda") || lower.contains("non-disclosure")) return "NDA";
        if (lower.contains("sow") || lower.contains("statement of work") || lower.contains("consulting")) return "SOW";
        if (lower.contains("dpa") || lower.contains("data processing")) return "DPA";
        if (lower.contains("sla")) return "SLA";
        return "MSA";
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
                        "You do not have access to ask questions about this contract."
                );
            }
        }

        return contract;
    }
}
