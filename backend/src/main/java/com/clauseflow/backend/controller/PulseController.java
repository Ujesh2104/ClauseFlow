package com.clauseflow.backend.controller;

import com.clauseflow.backend.entity.AuditLog;
import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.ContractStatus;
import com.clauseflow.backend.entity.User;
import com.clauseflow.backend.repository.AuditLogRepository;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api")
public class PulseController {

    private final ContractRepository contractRepository;
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public PulseController(
            ContractRepository contractRepository,
            AuditLogRepository auditLogRepository,
            UserRepository userRepository
    ) {
        this.contractRepository = contractRepository;
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    public record GlobalAuditLogResponse(
            Long id,
            Long contractId,
            String contractTitle,
            String actorEmail,
            String action,
            String details,
            Instant createdAt
    ) {
        public static GlobalAuditLogResponse from(AuditLog log) {
            return new GlobalAuditLogResponse(
                    log.getId(),
                    log.getContract().getId(),
                    log.getContract().getTitle(),
                    log.getActor().getEmail(),
                    log.getAction(),
                    log.getDetails(),
                    log.getCreatedAt()
            );
        }
    }

    public record PulseSummaryResponse(
            long totalContracts,
            long draftCount,
            long pendingReviewCount,
            long approvedCount,
            long rejectedCount,
            long recentAuditCount,
            int pulseScore
    ) {}

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAnyRole('ADMIN', 'LEGAL')")
    public ResponseEntity<List<GlobalAuditLogResponse>> getGlobalAuditLogs() {
        List<GlobalAuditLogResponse> logs = auditLogRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(GlobalAuditLogResponse::from)
                .toList();
        return ResponseEntity.ok(logs);
    }

    @GetMapping("/pulse/summary")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<PulseSummaryResponse> getPulseSummary(Authentication authentication) {
        boolean isPrivileged = hasRole(authentication, "ROLE_ADMIN") || hasRole(authentication, "ROLE_LEGAL");

        List<Contract> contracts;
        if (isPrivileged) {
            contracts = contractRepository.findAll();
        } else {
            User currentUser = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
            contracts = contractRepository.findByCreatedByIdOrderByCreatedAtDesc(currentUser.getId());
        }

        long totalContracts = contracts.size();
        long draftCount = countByStatus(contracts, ContractStatus.DRAFT);
        long pendingReviewCount = countByStatus(contracts, ContractStatus.PENDING_REVIEW);
        long approvedCount = countByStatus(contracts, ContractStatus.APPROVED);
        long rejectedCount = countByStatus(contracts, ContractStatus.REJECTED);
        long recentAuditCount = auditLogRepository.count();
        int pulseScore = calculatePulseScore(totalContracts, approvedCount, rejectedCount);

        return ResponseEntity.ok(new PulseSummaryResponse(
                totalContracts,
                draftCount,
                pendingReviewCount,
                approvedCount,
                rejectedCount,
                recentAuditCount,
                pulseScore
        ));
    }

    private long countByStatus(List<Contract> contracts, ContractStatus status) {
        return contracts.stream()
                .filter(c -> c.getStatus() == status)
                .count();
    }

    private int calculatePulseScore(long totalContracts, long approvedCount, long rejectedCount) {
        if (totalContracts == 0) {
            return 100;
        }
        double approvedRatio = (double) approvedCount / totalContracts;
        double rejectedRatio = (double) rejectedCount / totalContracts;
        int rawScore = (int) Math.round((approvedRatio * 100.0) - (rejectedRatio * 50.0));
        return Math.max(0, Math.min(100, rawScore));
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals(role));
    }
}
