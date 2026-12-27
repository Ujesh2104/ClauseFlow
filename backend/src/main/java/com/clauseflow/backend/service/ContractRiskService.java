package com.clauseflow.backend.service;

import com.clauseflow.backend.dto.ContractRiskDtos.AnalyzedClause;
import com.clauseflow.backend.dto.ContractRiskDtos.ContractRiskAnalysisResponse;
import com.clauseflow.backend.entity.Contract;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ContractRiskService {

    private static final Logger log = LoggerFactory.getLogger(ContractRiskService.class);

    private static final Pattern SECTION_HEADING_PATTERN = Pattern.compile(
            "^\\s*(?:(?:Section|Article|Clause)\\s+)?(\\d+(?:\\.\\d+)?)\\s*[\\.):\\-–—]?\\s*([A-Za-z][^\\r\\n:–—]*?)(?=\\s*(?::|–|—|\\r?\\n|\\.|\\$))",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern BARE_SECTION_START_PATTERN = Pattern.compile(
            "^\\s*(?:Section|Article|Clause)\\s+(\\d+(?:\\.\\d+)?)\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Set<String> UPPERCASE_ACRONYMS = Set.of(
            "SLA", "IP", "GDPR", "CCPA", "AI", "NDA", "MSA", "SOW", "DPA", "RTO", "RPO", "ACH", "USD", "SOC"
    );
    private static final Pattern NET_DAYS_PATTERN = Pattern.compile(
            "(?:net[-\\s]*(\\d{1,3})|within\\s+(?:[a-z-]+\\s+\\()?(\\d{1,3})\\)?\\s+days\\s+of\\s+(?:invoice|receipt))",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern NOTICE_DAYS_PATTERN = Pattern.compile(
            "(?:\\((\\d{1,3})\\)|\\b(\\d{1,3}))\\s+days['’]?\\s*(?:prior\\s+)?(?:written\\s+)?notice",
            Pattern.CASE_INSENSITIVE
    );

    private record CachedAnalysis(String contentHash, ContractRiskAnalysisResponse response) {}

    private final AiService aiService;
    private final ObjectMapper objectMapper;
    private final Map<Long, CachedAnalysis> cache = new ConcurrentHashMap<>();

    public ContractRiskService(AiService aiService) {
        this.aiService = aiService;
        this.objectMapper = new ObjectMapper();
    }

    public ContractRiskAnalysisResponse analyzeContract(Contract contract, boolean tryAi, boolean forceRefresh) {
        String content = contract.getContent() == null ? "" : contract.getContent().trim();
        String contentHash = sha256(contract.getTitle() + "::" + content);

        if (!forceRefresh) {
            CachedAnalysis cached = cache.get(contract.getId());
            if (cached != null && cached.contentHash().equals(contentHash)) {
                return cached.response();
            }
        }

        if (content.isBlank()) {
            ContractRiskAnalysisResponse emptyResponse = buildResponse(contract, "STANDARD", List.of());
            cache.put(contract.getId(), new CachedAnalysis(contentHash, emptyResponse));
            return emptyResponse;
        }

        ContractRiskAnalysisResponse result = null;
        if (tryAi) {
            result = tryAiAnalysis(contract);
        }

        if (result == null) {
            List<AnalyzedClause> ruleClauses = analyzeWithRules(contract.getId(), content);
            result = buildResponse(contract, "STANDARD", ruleClauses);
            log.info("Risk analysis for contract {} ({}) served by standard analyzer ({} clauses, score={}/100)",
                    contract.getId(), contract.getTitle(), ruleClauses.size(), result.overallRiskScore());
        } else {
            log.info("Risk analysis for contract {} ({}) served by AI Engine ({} clauses, score={}/100)",
                    contract.getId(), contract.getTitle(), result.clauses().size(), result.overallRiskScore());
        }

        cache.put(contract.getId(), new CachedAnalysis(contentHash, result));
        return result;
    }

    private ContractRiskAnalysisResponse tryAiAnalysis(Contract contract) {
        if (!aiService.isConfigured()) {
            log.warn("AI risk analysis skipped for contract {}: AI API key is not configured. Using standard analyzer.",
                    contract.getId());
            return null;
        }
        try {
            String prompt = buildStructuredPrompt(contract);
            String raw = aiService.generateText(prompt);
            List<AnalyzedClause> aiClauses = parseAiClauses(contract.getId(), raw);
            if (aiClauses.isEmpty()) {
                log.warn("AI Engine returned zero structured clauses for contract {}. Using standard analyzer.",
                        contract.getId());
                return null;
            }
            return buildResponse(contract, "AI", aiClauses);
        } catch (Exception ex) {
            log.warn("AI risk analysis failed for contract {} ({}). Using standard analyzer.",
                    contract.getId(), ex.getMessage());
            return null;
        }
    }

    private String buildStructuredPrompt(Contract contract) {
        return """
                You are a senior commercial contract risk analyst. Analyze the contract below and return ONLY valid JSON (no markdown fences, no commentary) matching this exact schema:
                {
                  "clauses": [
                    {
                      "section": "Section 4.1",
                      "title": "Short descriptive clause title",
                      "risk": "High" | "Medium" | "Low",
                      "text": "Exact verbatim snippet from the contract text",
                      "reason": "Concise 1-2 sentence explanation of why this clause is risky or safe",
                      "plainExplanation": "Plain-English summary in 1 sentence",
                      "keywords": ["liability", "cap"]
                    }
                  ]
                }

                Classify carefully:
                - High: uncapped/unlimited liability, one-sided liability cap, indemnification covering vendor's own negligence, 100%% remaining contract value termination penalty, unilateral immediate suspension.
                - Medium: aggressive late fees (e.g. 18%%-24%% per annum or 1.5%%-2%%/month), long auto-renewal notice windows (45-90 days) or price uplifts, non-standard payment windows (Net 15 or Net 60+), ambiguous deliverables/TBD terms.
                - Low: mutual confidentiality, governing law/jurisdiction, encryption/security SLA, standard Net 30 or mutual 30-day termination.

                Title: %s
                Counterparty: %s
                Contract Text:
                %s
                """.formatted(
                contract.getTitle(),
                contract.getClientName(),
                contract.getContent()
        );
    }

    private List<AnalyzedClause> parseAiClauses(Long contractId, String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        String jsonText = stripCodeFences(raw.trim());
        int startObj = jsonText.indexOf('{');
        int startArr = jsonText.indexOf('[');
        if (startObj >= 0 && (startArr < 0 || startObj < startArr)) {
            int endObj = jsonText.lastIndexOf('}');
            if (endObj > startObj) {
                jsonText = jsonText.substring(startObj, endObj + 1);
            }
        } else if (startArr >= 0) {
            int endArr = jsonText.lastIndexOf(']');
            if (endArr > startArr) {
                jsonText = jsonText.substring(startArr, endArr + 1);
            }
        }

        JsonNode root = objectMapper.readTree(jsonText);
        JsonNode clausesNode = root.isArray() ? root : root.path("clauses");
        if (!clausesNode.isArray()) {
            return List.of();
        }

        List<AnalyzedClause> parsed = new ArrayList<>();
        int idx = 1;
        for (JsonNode item : clausesNode) {
            String title = item.path("title").asString("").trim();
            String text = item.path("text").asString("").trim();
            String reason = item.path("reason").asString("").trim();
            if (title.isBlank() || text.isBlank()) {
                continue;
            }
            String section = item.path("section").asString("Section " + idx).trim();
            if (section.isBlank()) {
                section = "Section " + idx;
            }
            String risk = normalizeSeverity(item.path("risk").asString("Medium"));
            String plainExplanation = item.path("plainExplanation").asString(reason).trim();

            List<String> keywords = new ArrayList<>();
            JsonNode kwNode = item.path("keywords");
            if (kwNode.isArray()) {
                for (JsonNode kw : kwNode) {
                    String word = kw.asString("").trim().toLowerCase(Locale.ROOT);
                    if (!word.isBlank()) {
                        keywords.add(word);
                    }
                }
            }
            if (keywords.isEmpty()) {
                keywords.addAll(extractDefaultKeywords(title + " " + text));
            }

            parsed.add(new AnalyzedClause(
                    "contract-" + contractId + "-ai-" + idx,
                    contractId,
                    section,
                    title,
                    risk,
                    text,
                    reason.isBlank() ? "Flagged during AI risk inspection." : reason,
                    plainExplanation.isBlank() ? reason : plainExplanation,
                    keywords,
                    extractPaymentDays(text),
                    extractNoticeDays(text),
                    detectHasLiabilityCap(text)
            ));
            idx++;
        }
        return parsed;
    }

    public List<AnalyzedClause> analyzeWithRules(Long contractId, String content) {
        List<ClauseSegment> segments = splitIntoSegments(content);
        List<AnalyzedClause> findings = new ArrayList<>();
        Set<String> seenRuleKeys = new LinkedHashSet<>();

        int seq = 1;
        for (ClauseSegment segment : segments) {
            List<RuleMatch> matches = evaluateRulesForSegment(segment.text());
            for (RuleMatch match : matches) {
                String dedupeKey = match.ruleKey() + "::" + segment.section();
                if (!seenRuleKeys.add(dedupeKey)) {
                    continue;
                }
                findings.add(new AnalyzedClause(
                        "contract-" + contractId + "-rule-" + seq++,
                        contractId,
                        segment.section(),
                        match.title(),
                        match.risk(),
                        match.snippet().isBlank() ? segment.text() : match.snippet(),
                        match.reason(),
                        match.plainExplanation(),
                        match.keywords(),
                        extractPaymentDays(segment.text()),
                        extractNoticeDays(segment.text()),
                        detectHasLiabilityCap(segment.text())
                ));
            }
        }

        if (findings.isEmpty() && !content.isBlank()) {
            int fallbackLimit = Math.min(3, segments.size());
            for (int i = 0; i < fallbackLimit; i++) {
                ClauseSegment segment = segments.get(i);
                findings.add(new AnalyzedClause(
                        "contract-" + contractId + "-std-" + (i + 1),
                        contractId,
                        segment.section(),
                        "Standard Contractual Term",
                        "Low",
                        segment.text(),
                        "Reviewed against ClauseFlow risk patterns; no elevated liability, penalty, or renewal traps detected.",
                        "Standard commercial contract language with no abnormal risk indicators.",
                        extractDefaultKeywords(segment.text()),
                        extractPaymentDays(segment.text()),
                        extractNoticeDays(segment.text()),
                        detectHasLiabilityCap(segment.text())
                ));
            }
        }

        findings.sort((a, b) -> Integer.compare(severityRank(a.risk()), severityRank(b.risk())));
        return findings;
    }

    private List<RuleMatch> evaluateRulesForSegment(String rawText) {
        String lower = rawText.toLowerCase(Locale.ROOT);
        List<RuleMatch> matches = new ArrayList<>();

        // --- HIGH RISK PATTERNS ---
        if (containsAny(lower, "uncapped", "unlimited liability", "no monetary cap", "no cap on",
                "without limit", "without cap", "without any cap", "no limitation of liability",
                "unlimited responsibility", "shall not be capped", "unlimited damages",
                "liable without limit", "excludes any cap")) {
            matches.add(new RuleMatch(
                    "HIGH_UNCAPPED_LIABILITY",
                    "Uncapped Liability Exposure",
                    "High",
                    extractRelevantSnippet(rawText, "uncapped", "unlimited", "no monetary cap", "no cap", "without cap", "without any cap", "without limit"),
                    "Removes or omits a monetary liability ceiling, exposing the business to unlimited financial damages.",
                    "There is no maximum dollar limit on liability for covered claims under this clause.",
                    List.of("liability", "uncapped", "unlimited", "damages", "cap")
            ));
        } else if (containsAny(lower, "one-sided liability", "asymmetric liability")
                || (containsAny(lower, "sole and exclusive remedy", "total liability", "aggregate liability", "liability")
                && containsAny(lower, "vendor", "provider", "consultant")
                && containsAny(lower, "customer", "client")
                && containsAny(lower, "except", "excluded", "gross negligence", "$25,000", "$10,000", "one month", "1 month"))
                || (lower.contains("liability") && lower.contains("shall not exceed") && lower.contains("gross negligence"))) {
            matches.add(new RuleMatch(
                    "HIGH_ONE_SIDED_CAP",
                    "One-Sided Liability Cap",
                    "High",
                    extractRelevantSnippet(rawText, "liability", "not exceed", "exclusive remedy", "gross negligence"),
                    "Liability limit is asymmetric or capped far below contract value, including severe failures or gross negligence.",
                    "One party's total liability is tightly capped while leaving the other side with disproportionate exposure.",
                    List.of("liability", "cap", "asymmetric", "damages", "negligence")
            ));
        }

        if (containsAny(lower, "indemnif", "hold harmless")
                && containsAny(lower, "own negligence", "sole negligence", "vendor's negligence",
                "provider's negligence", "consultant's negligence", "negligence", "no monetary cap")) {
            matches.add(new RuleMatch(
                    "HIGH_NEGLIGENCE_INDEMNITY",
                    "Broad / Negligence Indemnification",
                    "High",
                    extractRelevantSnippet(rawText, "indemnif", "hold harmless", "negligence"),
                    "Requires indemnification covering the counterparty's own negligence or imposes uncapped indemnity obligations.",
                    "You may have to pay legal claims or damages even when the vendor's own negligence caused the issue.",
                    List.of("indemnity", "indemnification", "negligence", "claims", "liability")
            ));
        }

        if ((containsAny(lower, "100%", "full remaining", "remaining contract value", "remaining committed",
                "entire remaining", "accelerated fees", "early-cancellation fee", "early termination fee", "20% early")
                && containsAny(lower, "terminat", "cancel", "remaining", "convenience", "fee"))
                || (lower.contains("early termination") && containsAny(lower, "penalty", "100%", "remaining"))) {
            matches.add(new RuleMatch(
                    "HIGH_TERMINATION_PENALTY",
                    "Early Termination Penalty",
                    "High",
                    extractRelevantSnippet(rawText, "100%", "remaining", "termination", "cancellation", "penalty"),
                    "Early exit triggers up to 100% of remaining committed fees or heavy cancellation penalties regardless of performance.",
                    "Ending the contract early requires paying the remaining fees or a steep cancellation penalty.",
                    List.of("termination", "penalty", "100%", "cancellation", "exit")
            ));
        }

        if (containsAny(lower, "suspend access immediately", "without notice", "48 hours", "forty-eight (48) hours")
                && containsAny(lower, "delinquency", "breach", "incident", "suspend")) {
            matches.add(new RuleMatch(
                    "HIGH_SUSPENSION_OR_SLA",
                    "Immediate Suspension / Tight Breach SLA",
                    "High",
                    extractRelevantSnippet(rawText, "suspend", "delinquency", "48 hours", "forty-eight"),
                    "Allows abrupt service suspension with minimal cure window or enforces strict incident-notice SLA penalties.",
                    "Service can be suspended rapidly upon late payment or tight breach reporting deadlines apply.",
                    List.of("suspension", "breach", "sla", "notice", "delinquency")
            ));
        }

        // --- MEDIUM RISK PATTERNS ---
        if (containsAny(lower, "late fee", "late payment", "overdue", "delinquen", "interest")
                && containsAny(lower, "24%", "18%", "2%", "1.5%", "per annum", "per month", "administrative fee")) {
            matches.add(new RuleMatch(
                    "MEDIUM_LATE_FEE",
                    "Aggressive Late Payment Fee",
                    "Medium",
                    extractRelevantSnippet(rawText, "late", "overdue", "interest", "24%", "2%", "1.5%"),
                    "Applies steep late payment interest or administrative penalties (e.g., 1.5%–2% monthly or 18%–24% per annum).",
                    "Overdue invoices accrue high monthly or annual interest charges.",
                    List.of("payment", "late", "fee", "interest", "overdue", "24%")
            ));
        }

        if (containsAny(lower, "auto-renew", "autorenew", "automatically renew", "successive 12-month", "uplift")
                || (containsAny(lower, "60 days", "sixty (60) days", "45 days", "forty-five (45) days", "90 days", "ninety (90) days")
                && containsAny(lower, "renewal", "renew", "non-renewal", "prior to expiration"))) {
            matches.add(new RuleMatch(
                    "MEDIUM_AUTO_RENEWAL",
                    "Auto-Renewal & Notice Window",
                    "Medium",
                    extractRelevantSnippet(rawText, "auto", "renew", "uplift", "60", "45", "90", "notice"),
                    "Contains automatic renewal (potentially with price uplift) and a strict 45–90 day advance cancellation window.",
                    "The contract renews automatically unless written notice is sent well before the renewal deadline.",
                    List.of("renewal", "auto-renewal", "notice", "uplift", "term")
            ));
        }

        if (containsAny(lower, "net 7", "net-7", "net 10", "net-10", "net 14", "net-14", "net 15", "net-15",
                "net 60", "net-60", "sixty (60) days", "due upon receipt", "payable immediately")) {
            matches.add(new RuleMatch(
                    "MEDIUM_PAYMENT_WINDOW",
                    "Non-Standard Payment Terms",
                    "Medium",
                    extractRelevantSnippet(rawText, "net", "payable", "invoice", "due upon", "sixty"),
                    "Payment window falls outside the standard Net-30/45 window, impacting short-term cash flow or receivables.",
                    "Invoices have an unusually short or extended payment due window compared to standard Net-30 terms.",
                    List.of("payment", "invoice", "net", "days", "billing")
            ));
        }

        if (containsAny(lower, "\"tbd\"", "to be determined", "left blank", "not attached hereto",
                "deemed approval", "mutual email confirmation", "remain the sole property", "no annual cap on audit")) {
            matches.add(new RuleMatch(
                    "MEDIUM_UNDEFINED_OR_IP",
                    "Undefined Schedule / Asymmetric Terms",
                    "Medium",
                    extractRelevantSnippet(rawText, "tbd", "blank", "not attached", "deemed", "sole property", "audit"),
                    "Leaves SLA targets, reference dates, acceptance criteria, or IP ownership ambiguous or favorable to one side.",
                    "Important operational metrics, schedules, or IP ownership terms are left open or weighted toward one party.",
                    List.of("sla", "tbd", "deliverables", "ip", "audit", "schedule")
            ));
        }

        // --- LOW RISK PATTERNS ---
        if (containsAny(lower, "mutual confidentiality", "confidential information", "non-disclosure",
                "receiving party", "trade secrets")) {
            matches.add(new RuleMatch(
                    "LOW_CONFIDENTIALITY",
                    "Confidentiality Protection",
                    "Low",
                    extractRelevantSnippet(rawText, "confidential", "non-disclosure", "trade secrets"),
                    "Establishes standard confidentiality obligations protecting sensitive business and technical information.",
                    "Both sides agree to keep confidential and proprietary information private.",
                    List.of("confidentiality", "nda", "secrets", "privacy")
            ));
        }

        if (containsAny(lower, "governing law", "laws of the state", "jurisdiction", "arbitration", "delaware")) {
            matches.add(new RuleMatch(
                    "LOW_GOVERNING_LAW",
                    "Governing Law & Jurisdiction",
                    "Low",
                    extractRelevantSnippet(rawText, "governing law", "jurisdiction", "venue", "delaware", "arbitration"),
                    "Specifies predictable governing law and dispute framework aligned with commercial standards.",
                    "Defines which state or country's laws apply if a legal dispute arises.",
                    List.of("governing", "law", "jurisdiction", "venue")
            ));
        }

        if (containsAny(lower, "encryption", "aes-256", "tls", "soc 2", "iso 27001", "gdpr", "ccpa",
                "standard contractual clauses", "99.95%", "99.9%", "multi-region backups", "delete or return")) {
            matches.add(new RuleMatch(
                    "LOW_SECURITY_SLA",
                    "Security, Privacy & Encryption SLA",
                    "Low",
                    extractRelevantSnippet(rawText, "encryption", "soc 2", "gdpr", "ccpa", "99.9", "backups", "delete"),
                    "Commits to recognized security controls, data privacy compliance, uptime SLA, or post-termination data deletion.",
                    "Includes industry-standard security, encryption, privacy, and uptime safeguards.",
                    List.of("security", "encryption", "soc", "gdpr", "sla", "uptime")
            ));
        }

        if (matches.stream().noneMatch(m -> m.risk().equals("High") || m.risk().equals("Medium"))
                && containsAny(lower, "net 30", "net-30", "thirty (30) days", "material breach")) {
            matches.add(new RuleMatch(
                    "LOW_STANDARD_TERMS",
                    "Standard Commercial Terms",
                    "Low",
                    extractRelevantSnippet(rawText, "net 30", "thirty (30) days", "material breach"),
                    "Aligned with standard 30-day invoice and cure/termination protections.",
                    "Follows standard Net-30 payment timing and balanced 30-day termination notice.",
                    List.of("net 30", "termination", "notice", "breach")
            ));
        }

        return matches;
    }

    private List<ClauseSegment> splitIntoSegments(String content) {
        String normalized = content.replace("\r\n", "\n").trim();
        // Ensure numbered clauses starting on new lines also start their own segment cleanly
        String preSplit = normalized.replaceAll("(?m)\\n(?=\\s*(?:(?:Section|Article|Clause)\\s+)?\\d+(?:\\.\\d+)?\\s*[\\.):])", "\n\n");
        String[] rawBlocks = preSplit.split("\\n\\s*\\n+");
        List<ClauseSegment> segments = new ArrayList<>();

        int fallbackSectionIndex = 1;
        for (String block : rawBlocks) {
            String trimmedBlock = block.trim();
            if (trimmedBlock.isEmpty()) {
                continue;
            }
            String sectionLabel = extractSectionLabel(trimmedBlock, fallbackSectionIndex);
            String bodyWithoutHeading = stripHeadingPrefix(trimmedBlock);

            // Split dense paragraphs into sentences when multiple distinct clauses appear in one block
            if (bodyWithoutHeading.length() > 260 || countSentences(bodyWithoutHeading) > 2) {
                String[] sentences = bodyWithoutHeading.split("(?<=[.!?;])\\s+");
                for (String sentence : sentences) {
                    String s = sentence.trim();
                    if (s.length() >= 18) {
                        segments.add(new ClauseSegment(sectionLabel, s));
                    }
                }
            } else {
                segments.add(new ClauseSegment(sectionLabel, trimmedBlock));
            }
            fallbackSectionIndex++;
        }

        if (segments.isEmpty() && !normalized.isEmpty()) {
            segments.add(new ClauseSegment("Section 1", normalized));
        }
        return segments;
    }

    private String extractSectionLabel(String block, int index) {
        String firstLine = block.split("\\n", 2)[0].trim();
        Matcher bareMatcher = BARE_SECTION_START_PATTERN.matcher(firstLine);

        Matcher matcher = SECTION_HEADING_PATTERN.matcher(firstLine);
        if (matcher.find()) {
            String num = matcher.group(1).trim();
            String rawTitle = matcher.group(2) == null ? "" : matcher.group(2).trim();
            // Reject full prose sentences mistakenly captured as a heading
            String[] words = rawTitle.split("\\s+");
            if (!rawTitle.isBlank() && words.length <= 6 && rawTitle.length() <= 54) {
                return "Section " + num + " · " + formatSectionTitle(rawTitle);
            }
            return "Section " + num;
        }
        if (bareMatcher.find()) {
            return "Section " + bareMatcher.group(1).trim();
        }
        return "Section " + index;
    }

    private String formatSectionTitle(String rawTitle) {
        String trimmed = rawTitle.replaceAll("[:.\\-–—]+$", "").trim();
        boolean allUpper = trimmed.equals(trimmed.toUpperCase(Locale.ROOT)) && !trimmed.equals(trimmed.toLowerCase(Locale.ROOT));
        if (!allUpper) {
            return trimmed;
        }
        String[] tokens = trimmed.split("\\s+");
        List<String> formatted = new ArrayList<>(tokens.length);
        for (int i = 0; i < tokens.length; i++) {
            String token = tokens[i];
            String cleanAlpha = token.replaceAll("[^A-Za-z]", "");
            if (UPPERCASE_ACRONYMS.contains(cleanAlpha)) {
                formatted.add(token);
            } else if (i > 0 && (token.equals("AND") || token.equals("OF") || token.equals("FOR") || token.equals("THE") || token.equals("TO"))) {
                formatted.add(token.toLowerCase(Locale.ROOT));
            } else if (token.length() > 1) {
                formatted.add(token.substring(0, 1).toUpperCase(Locale.ROOT) + token.substring(1).toLowerCase(Locale.ROOT));
            } else {
                formatted.add(token);
            }
        }
        return String.join(" ", formatted);
    }

    private String stripHeadingPrefix(String block) {
        String[] lines = block.split("\\n", 2);
        if (lines.length == 2 && (SECTION_HEADING_PATTERN.matcher(lines[0].trim()).find()
                || BARE_SECTION_START_PATTERN.matcher(lines[0].trim()).find())) {
            return lines[1].trim();
        }
        int colonIdx = block.indexOf(':');
        if (colonIdx > 0 && colonIdx <= 60) {
            String prefix = block.substring(0, colonIdx).trim();
            if (prefix.matches("^\\d+(?:\\.\\d+)?\\.?\\s+[A-Za-z].*")) {
                return block.substring(colonIdx + 1).trim();
            }
        }
        return block;
    }

    private int countSentences(String text) {
        int count = 0;
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch == '.' || ch == ';') {
                count++;
            }
        }
        return count;
    }

    private ContractRiskAnalysisResponse buildResponse(
            Contract contract,
            String analysisSource,
            List<AnalyzedClause> clauses
    ) {
        int high = 0;
        int medium = 0;
        int low = 0;
        for (AnalyzedClause c : clauses) {
            if ("High".equalsIgnoreCase(c.risk())) {
                high++;
            } else if ("Medium".equalsIgnoreCase(c.risk())) {
                medium++;
            } else {
                low++;
            }
        }
        int totalClauses = clauses.size();
        int score = totalClauses == 0
                ? 0
                : (int) Math.max(0, Math.min(100,
                        Math.round(((high * 100.0) + (medium * 50.0) + (low * 15.0)) / totalClauses)));
        return new ContractRiskAnalysisResponse(
                contract.getId(),
                contract.getTitle(),
                score,
                high,
                medium,
                low,
                analysisSource,
                clauses
        );
    }

    private String extractRelevantSnippet(String fullText, String... terms) {
        String trimmed = fullText.trim();
        if (trimmed.length() <= 320) {
            return trimmed;
        }
        String lower = trimmed.toLowerCase(Locale.ROOT);
        for (String term : terms) {
            int pos = lower.indexOf(term.toLowerCase(Locale.ROOT));
            if (pos >= 0) {
                int start = Math.max(0, pos - 90);
                int end = Math.min(trimmed.length(), pos + 220);
                String prefix = start > 0 ? "..." : "";
                String suffix = end < trimmed.length() ? "..." : "";
                return prefix + trimmed.substring(start, end).trim() + suffix;
            }
        }
        return trimmed.substring(0, 300).trim() + "...";
    }

    private boolean containsAny(String haystack, String... needles) {
        for (String needle : needles) {
            if (haystack.contains(needle)) {
                return true;
            }
        }
        return false;
    }

    private String normalizeSeverity(String raw) {
        String upper = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (upper.contains("HIGH")) return "High";
        if (upper.contains("LOW")) return "Low";
        return "Medium";
    }

    private int severityRank(String risk) {
        if ("High".equalsIgnoreCase(risk)) return 0;
        if ("Medium".equalsIgnoreCase(risk)) return 1;
        return 2;
    }

    private Integer extractPaymentDays(String text) {
        Matcher matcher = NET_DAYS_PATTERN.matcher(text);
        if (matcher.find()) {
            String group = matcher.group(1) != null ? matcher.group(1) : matcher.group(2);
            if (group != null) {
                try {
                    return Integer.parseInt(group);
                } catch (NumberFormatException ignored) {
                    return null;
                }
            }
        }
        return null;
    }

    private Integer extractNoticeDays(String text) {
        Matcher matcher = NOTICE_DAYS_PATTERN.matcher(text);
        if (matcher.find()) {
            String group = matcher.group(1) != null ? matcher.group(1) : matcher.group(2);
            if (group != null) {
                try {
                    return Integer.parseInt(group);
                } catch (NumberFormatException ignored) {
                    return null;
                }
            }
        }
        return null;
    }

    private Boolean detectHasLiabilityCap(String text) {
        String lower = text.toLowerCase(Locale.ROOT);
        if (!lower.contains("liability")) {
            return null;
        }
        if (containsAny(lower, "uncapped", "unlimited liability", "no monetary cap", "no cap", "without cap")) {
            return false;
        }
        return containsAny(lower, "shall not exceed", "capped at", "aggregate liability");
    }

    private List<String> extractDefaultKeywords(String text) {
        List<String> keywords = new ArrayList<>();
        String lower = text.toLowerCase(Locale.ROOT);
        for (String candidate : List.of("liability", "indemnity", "negligence", "termination",
                "penalty", "payment", "fee", "renewal", "confidentiality", "security", "law", "sla")) {
            if (lower.contains(candidate)) {
                keywords.add(candidate);
            }
        }
        if (keywords.isEmpty()) {
            keywords.add("clause");
        }
        return keywords;
    }

    private String stripCodeFences(String raw) {
        String cleaned = raw;
        if (cleaned.startsWith("```")) {
            int firstNewline = cleaned.indexOf('\n');
            if (firstNewline > 0) {
                cleaned = cleaned.substring(firstNewline + 1);
            }
        }
        if (cleaned.endsWith("```")) {
            cleaned = cleaned.substring(0, cleaned.length() - 3);
        }
        return cleaned.trim();
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(bytes);
        } catch (Exception ex) {
            return Integer.toHexString(value.hashCode());
        }
    }

    private record ClauseSegment(String section, String text) {}

    private record RuleMatch(
            String ruleKey,
            String title,
            String risk,
            String snippet,
            String reason,
            String plainExplanation,
            List<String> keywords
    ) {}
}
