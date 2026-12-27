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

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/contracts/{id}/plain-speak")
public class PlainSpeakController {

    private static final Logger log = LoggerFactory.getLogger(PlainSpeakController.class);

    public record PlainClauseItem(
            String id,
            String section,
            String title,
            String text,
            String plainExplanation
    ) {}

    public record PlainSpeakResponse(
            Long contractId,
            String analysisSource,
            List<PlainClauseItem> clauses
    ) {}

    private record CachedPlainSpeak(String contentHash, PlainSpeakResponse response) {}

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;
    private final ContractRiskService contractRiskService;
    private final AiService aiService;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<Long, CachedPlainSpeak> cache = new ConcurrentHashMap<>();

    public PlainSpeakController(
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

    @PostMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<PlainSpeakResponse> translatePlainSpeak(
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean refresh,
            Authentication authentication
    ) {
        Contract contract = findContractAndCheckAccess(id, authentication);
        String content = contract.getContent() == null ? "" : contract.getContent().trim();
        String contentHash = sha256(contract.getTitle() + "::" + content);

        if (!refresh) {
            CachedPlainSpeak cached = cache.get(contract.getId());
            if (cached != null && cached.contentHash().equals(contentHash)) {
                return ResponseEntity.ok(cached.response());
            }
        }

        ContractRiskAnalysisResponse base = contractRiskService.analyzeContract(contract, false, false);
        List<AnalyzedClause> clauses = base.clauses();
        if (clauses.isEmpty()) {
            PlainSpeakResponse empty = new PlainSpeakResponse(contract.getId(), "STANDARD", List.of());
            cache.put(contract.getId(), new CachedPlainSpeak(contentHash, empty));
            return ResponseEntity.ok(empty);
        }

        PlainSpeakResponse aiResult = tryAiPlainSpeak(contract, clauses);
        if (aiResult != null) {
            log.info("PlainSpeak for contract {} served by AI Engine ({} clauses)", contract.getId(), aiResult.clauses().size());
            cache.put(contract.getId(), new CachedPlainSpeak(contentHash, aiResult));
            return ResponseEntity.ok(aiResult);
        }

        List<PlainClauseItem> fallbackItems = clauses.stream()
                .map(c -> new PlainClauseItem(c.id(), c.section(), c.title(), c.text(), c.plainExplanation()))
                .toList();
        PlainSpeakResponse fallback = new PlainSpeakResponse(contract.getId(), "STANDARD", fallbackItems);
        log.info("PlainSpeak for contract {} served by standard analyzer ({} clauses)", contract.getId(), fallbackItems.size());
        cache.put(contract.getId(), new CachedPlainSpeak(contentHash, fallback));
        return ResponseEntity.ok(fallback);
    }

    private PlainSpeakResponse tryAiPlainSpeak(Contract contract, List<AnalyzedClause> clauses) {
        if (!aiService.isConfigured()) {
            return null;
        }
        try {
            String clauseList = clauses.stream()
                    .map(c -> "id=\"" + c.id() + "\" | section=\"" + c.section() + "\" | title=\"" + c.title() + "\" | text=\"" + c.text() + "\"")
                    .collect(Collectors.joining("\n"));

            String prompt = """
                    Rewrite each contract clause below into 1-2 sentences of clear, plain English for a business reader.
                    Return ONLY valid JSON matching:
                    {"explanations":[{"id":"...","plainExplanation":"..."}]}

                    Contract: %s
                    Clauses:
                    %s
                    """.formatted(contract.getTitle(), clauseList);

            String raw = aiService.generateText(prompt);
            String cleaned = stripFences(raw);
            int start = cleaned.indexOf('{');
            int end = cleaned.lastIndexOf('}');
            if (start >= 0 && end > start) {
                cleaned = cleaned.substring(start, end + 1);
            }

            JsonNode root = objectMapper.readTree(cleaned);
            JsonNode arr = root.path("explanations");
            if (!arr.isArray() || arr.isEmpty()) {
                return null;
            }

            Map<String, String> byId = new ConcurrentHashMap<>();
            for (JsonNode item : arr) {
                String cid = item.path("id").asString("").trim();
                String exp = item.path("plainExplanation").asString("").trim();
                if (!cid.isBlank() && !exp.isBlank()) {
                    byId.put(cid, exp);
                }
            }
            if (byId.isEmpty()) {
                return null;
            }

            List<PlainClauseItem> merged = new ArrayList<>();
            for (AnalyzedClause c : clauses) {
                merged.add(new PlainClauseItem(
                        c.id(),
                        c.section(),
                        c.title(),
                        c.text(),
                        byId.getOrDefault(c.id(), c.plainExplanation())
                ));
            }
            return new PlainSpeakResponse(contract.getId(), "AI", merged);
        } catch (Exception ex) {
            log.warn("PlainSpeak AI Engine call failed for contract {} ({}). Using standard analyzer.",
                    contract.getId(), ex.getMessage());
            return null;
        }
    }

    private String stripFences(String raw) {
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

    private String sha256(String value) {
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
                        "You do not have access to inspect this contract."
                );
            }
        }

        return contract;
    }
}
