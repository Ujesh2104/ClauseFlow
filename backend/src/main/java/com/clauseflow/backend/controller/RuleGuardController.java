package com.clauseflow.backend.controller;

import com.clauseflow.backend.entity.PlaybookRuleConfig;
import com.clauseflow.backend.repository.PlaybookRuleConfigRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/api/ruleguard/rules")
public class RuleGuardController {

    private static final long WORKSPACE_RULE_ID = 1L;
    private static final int DEFAULT_PAYMENT_DAYS_MAX = 45;
    private static final boolean DEFAULT_LIABILITY_CAP_REQUIRED = true;
    private static final int DEFAULT_NOTICE_DAYS_MIN = 30;

    private final PlaybookRuleConfigRepository ruleRepository;

    public RuleGuardController(PlaybookRuleConfigRepository ruleRepository) {
        this.ruleRepository = ruleRepository;
    }

    public record PlaybookRulesRequest(
            @Min(value = 1, message = "Payment days max must be at least 1.")
            @Max(value = 180, message = "Payment days max must be at most 180.")
            int paymentDaysMax,

            boolean liabilityCapRequired,

            @Min(value = 0, message = "Notice days min must be at least 0.")
            @Max(value = 180, message = "Notice days min must be at most 180.")
            int noticeDaysMin
    ) {}

    public record PlaybookRulesResponse(
            int paymentDaysMax,
            boolean liabilityCapRequired,
            int noticeDaysMin,
            String updatedByEmail,
            Instant updatedAt
    ) {
        public static PlaybookRulesResponse from(PlaybookRuleConfig config) {
            return new PlaybookRulesResponse(
                    config.getPaymentDaysMax(),
                    config.isLiabilityCapRequired(),
                    config.getNoticeDaysMin(),
                    config.getUpdatedByEmail(),
                    config.getUpdatedAt()
            );
        }
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<PlaybookRulesResponse> getRules() {
        PlaybookRuleConfig config = getOrCreateConfig();
        return ResponseEntity.ok(PlaybookRulesResponse.from(config));
    }

    @PutMapping
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<PlaybookRulesResponse> updateRules(
            @Valid @RequestBody PlaybookRulesRequest request,
            Authentication authentication
    ) {
        PlaybookRuleConfig config = getOrCreateConfig();
        config.setPaymentDaysMax(request.paymentDaysMax());
        config.setLiabilityCapRequired(request.liabilityCapRequired());
        config.setNoticeDaysMin(request.noticeDaysMin());
        config.setUpdatedByEmail(authentication.getName());

        PlaybookRuleConfig saved = ruleRepository.save(config);
        return ResponseEntity.ok(PlaybookRulesResponse.from(saved));
    }

    @PostMapping("/reset")
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<PlaybookRulesResponse> resetRules(Authentication authentication) {
        PlaybookRuleConfig config = getOrCreateConfig();
        config.setPaymentDaysMax(DEFAULT_PAYMENT_DAYS_MAX);
        config.setLiabilityCapRequired(DEFAULT_LIABILITY_CAP_REQUIRED);
        config.setNoticeDaysMin(DEFAULT_NOTICE_DAYS_MIN);
        config.setUpdatedByEmail(authentication.getName());

        PlaybookRuleConfig saved = ruleRepository.save(config);
        return ResponseEntity.ok(PlaybookRulesResponse.from(saved));
    }

    private PlaybookRuleConfig getOrCreateConfig() {
        return ruleRepository.findById(WORKSPACE_RULE_ID).orElseGet(() -> {
            PlaybookRuleConfig defaults = new PlaybookRuleConfig();
            defaults.setId(WORKSPACE_RULE_ID);
            defaults.setPaymentDaysMax(DEFAULT_PAYMENT_DAYS_MAX);
            defaults.setLiabilityCapRequired(DEFAULT_LIABILITY_CAP_REQUIRED);
            defaults.setNoticeDaysMin(DEFAULT_NOTICE_DAYS_MIN);
            defaults.setUpdatedByEmail("system@clauseflow.com");
            return ruleRepository.save(defaults);
        });
    }
}
