package com.clauseflow.backend.controller;

import com.clauseflow.backend.dto.ContractDiffResponse;
import com.clauseflow.backend.dto.ContractDiffResponse.DiffLine;
import com.clauseflow.backend.dto.ContractDtos.ContractResponse;
import com.clauseflow.backend.dto.ContractDtos.CreateContractRequest;
import com.clauseflow.backend.dto.ContractDtos.DealLinkRequest;
import com.clauseflow.backend.dto.ContractDtos.ReviewContractRequest;
import com.clauseflow.backend.entity.AuditLog;
import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.ContractStatus;
import com.clauseflow.backend.entity.ContractVersion;
import com.clauseflow.backend.entity.User;
import com.clauseflow.backend.repository.AuditLogRepository;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.ContractVersionRepository;
import com.clauseflow.backend.repository.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/contracts")
public class ContractController {

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final ContractVersionRepository contractVersionRepository;

    public ContractController(
            ContractRepository contractRepository,
            UserRepository userRepository,
            AuditLogRepository auditLogRepository,
            ContractVersionRepository contractVersionRepository
    ) {
        this.contractRepository = contractRepository;
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.contractVersionRepository = contractVersionRepository;
    }

    public record RenewContractRequest(
            LocalDate expiryDate,
            LocalDate renewalDate
    ) {}

    public record ContractVersionResponse(
            Long id,
            Long contractId,
            int versionNumber,
            String title,
            String clientName,
            String content,
            String createdByEmail,
            Instant createdAt
    ) {
        public static ContractVersionResponse from(ContractVersion version) {
            return new ContractVersionResponse(
                    version.getId(),
                    version.getContract().getId(),
                    version.getVersionNumber(),
                    version.getTitle(),
                    version.getClientName(),
                    version.getContent(),
                    version.getCreatedByEmail(),
                    version.getCreatedAt()
            );
        }
    }

    public record AuditLogResponse(
            Long id,
            Long contractId,
            String actorEmail,
            String action,
            String details,
            Instant createdAt
    ) {
        public static AuditLogResponse from(AuditLog log) {
            return new AuditLogResponse(
                    log.getId(),
                    log.getContract().getId(),
                    log.getActor().getEmail(),
                    log.getAction(),
                    log.getDetails(),
                    log.getCreatedAt()
            );
        }
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<ContractResponse> createContract(
            @Valid @RequestBody CreateContractRequest request,
            Authentication authentication
    ) {
        User creator = getCurrentUser(authentication);

        Contract contract = new Contract();
        applyContractFields(contract, request);
        contract.setStatus(ContractStatus.DRAFT);
        contract.setCreatedBy(creator);

        Contract saved = contractRepository.save(contract);
        saveVersionSnapshot(saved, 1, creator.getEmail());
        auditLogRepository.save(new AuditLog(saved, creator, "CREATED", "Contract created as DRAFT."));
        return ResponseEntity.status(HttpStatus.CREATED).body(ContractResponse.from(saved));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<ContractResponse>> listContracts(
            @RequestParam(required = false) ContractStatus status,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        boolean isPrivileged = hasRole(authentication, "ROLE_ADMIN") || hasRole(authentication, "ROLE_LEGAL");

        List<Contract> contracts;
        if (isPrivileged) {
            contracts = (status != null)
                    ? contractRepository.findByStatusOrderByCreatedAtDesc(status)
                    : contractRepository.findAllByOrderByCreatedAtDesc();
        } else {
            contracts = contractRepository.findByCreatedByIdOrderByCreatedAtDesc(currentUser.getId());
            if (status != null) {
                contracts = contracts.stream()
                        .filter(c -> c.getStatus() == status)
                        .toList();
            }
        }

        return ResponseEntity.ok(contracts.stream().map(ContractResponse::from).toList());
    }

    @GetMapping("/renewals")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<ContractResponse>> listUpcomingRenewals(
            @RequestParam(defaultValue = "30") int days,
            Authentication authentication
    ) {
        if (days < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Days must be non-negative.");
        }

        User currentUser = getCurrentUser(authentication);
        boolean isPrivileged = hasRole(authentication, "ROLE_ADMIN") || hasRole(authentication, "ROLE_LEGAL");

        List<Contract> contracts = isPrivileged
                ? contractRepository.findAllByOrderByCreatedAtDesc()
                : contractRepository.findByCreatedByIdOrderByCreatedAtDesc(currentUser.getId());

        LocalDate today = LocalDate.now();
        LocalDate cutoff = today.plusDays(days);

        List<ContractResponse> upcoming = contracts.stream()
                .filter(c -> isWithinRange(c.getRenewalDate(), today, cutoff)
                        || isWithinRange(c.getExpiryDate(), today, cutoff))
                .map(ContractResponse::from)
                .toList();

        return ResponseEntity.ok(upcoming);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<ContractResponse> getContract(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        boolean isPrivileged = hasRole(authentication, "ROLE_ADMIN") || hasRole(authentication, "ROLE_LEGAL");
        if (!isPrivileged && !contract.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this contract.");
        }

        return ResponseEntity.ok(ContractResponse.from(contract));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SALES', 'ADMIN')")
    public ResponseEntity<ContractResponse> updateContract(
            @PathVariable Long id,
            @Valid @RequestBody CreateContractRequest request,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = getModifiableContract(id, authentication, currentUser, "edit", "edited");
        applyContractFields(contract, request);

        Contract updated = contractRepository.save(contract);
        int nextVersion = contractVersionRepository
                .findTopByContractIdOrderByVersionNumberDesc(updated.getId())
                .map(v -> v.getVersionNumber() + 1)
                .orElse(1);
        saveVersionSnapshot(updated, nextVersion, currentUser.getEmail());
        auditLogRepository.save(new AuditLog(updated, currentUser, "UPDATED", "Contract details updated."));
        return ResponseEntity.ok(ContractResponse.from(updated));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SALES', 'ADMIN')")
    public ResponseEntity<Void> deleteContract(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = getModifiableContract(id, authentication, currentUser, "delete", "deleted");

        contractRepository.delete(contract);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/submit")
    @PreAuthorize("hasAnyRole('SALES', 'ADMIN')")
    public ResponseEntity<ContractResponse> submitForReview(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        boolean isAdmin = hasRole(authentication, "ROLE_ADMIN");
        if (!isAdmin && !contract.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the creator or an admin can submit this contract.");
        }

        if (contract.getStatus() != ContractStatus.DRAFT && contract.getStatus() != ContractStatus.REJECTED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only DRAFT or REJECTED contracts can be submitted for review.");
        }

        contract.setStatus(ContractStatus.PENDING_REVIEW);
        contract.setReviewedBy(null);
        contract.setReviewComment(null);

        Contract updated = contractRepository.save(contract);
        auditLogRepository.save(new AuditLog(updated, currentUser, "SUBMITTED", "Contract submitted for legal review."));
        return ResponseEntity.ok(ContractResponse.from(updated));
    }

    @PostMapping("/{id}/review")
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<ContractResponse> reviewContract(
            @PathVariable Long id,
            @Valid @RequestBody ReviewContractRequest request,
            Authentication authentication
    ) {
        User reviewer = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        if (contract.getStatus() != ContractStatus.PENDING_REVIEW) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only PENDING_REVIEW contracts can be reviewed.");
        }

        String normalized = request.decision().trim().toUpperCase();
        if (!normalized.equals("APPROVED") && !normalized.equals("REJECTED")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Decision must be APPROVED or REJECTED.");
        }

        String trimmedComment = request.comment() != null ? request.comment().trim() : null;
        contract.setStatus(ContractStatus.valueOf(normalized));
        contract.setReviewedBy(reviewer);
        contract.setReviewComment(trimmedComment);

        Contract updated = contractRepository.save(contract);
        String logDetails = (trimmedComment != null && !trimmedComment.isEmpty())
                ? trimmedComment
                : "Contract " + normalized.toLowerCase() + ".";
        auditLogRepository.save(new AuditLog(updated, reviewer, normalized, logDetails));
        return ResponseEntity.ok(ContractResponse.from(updated));
    }

    @PostMapping("/{id}/execute")
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<ContractResponse> executeContract(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User actor = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        if (contract.getStatus() != ContractStatus.APPROVED) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only APPROVED contracts can be marked as executed."
            );
        }

        contract.setStatus(ContractStatus.EXECUTED);
        Contract updated = contractRepository.save(contract);
        auditLogRepository.save(new AuditLog(updated, actor, "EXECUTED", "Contract marked as executed."));
        return ResponseEntity.ok(ContractResponse.from(updated));
    }

    @PatchMapping("/{id}/renew")
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<ContractResponse> renewContract(
            @PathVariable Long id,
            @RequestBody RenewContractRequest request,
            Authentication authentication
    ) {
        User actor = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);
        LocalDate nextExpiry = request.expiryDate() != null ? request.expiryDate() : request.renewalDate();
        if (nextExpiry == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A new expiry date is required.");
        }
        LocalDate existingDate = contract.getExpiryDate() != null ? contract.getExpiryDate() : contract.getRenewalDate();
        if (existingDate != null && !nextExpiry.isAfter(existingDate)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "New expiry date must be later than " + existingDate + "."
            );
        }

        contract.setExpiryDate(nextExpiry);
        contract.setRenewalDate(request.renewalDate() != null ? request.renewalDate() : nextExpiry);

        Contract updated = contractRepository.save(contract);
        auditLogRepository.save(new AuditLog(updated, actor, "RENEWED", "Contract renewed through " + nextExpiry + "."));
        return ResponseEntity.ok(ContractResponse.from(updated));
    }

    @GetMapping("/{id}/audit-logs")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<AuditLogResponse>> getAuditLogs(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        boolean isPrivileged = hasRole(authentication, "ROLE_ADMIN") || hasRole(authentication, "ROLE_LEGAL");
        if (!isPrivileged && !contract.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You do not have access to this contract's audit logs."
            );
        }

        List<AuditLogResponse> logs = auditLogRepository.findByContractIdOrderByCreatedAtDesc(id)
                .stream()
                .map(AuditLogResponse::from)
                .toList();
        return ResponseEntity.ok(logs);
    }

    @GetMapping("/{id}/versions")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<ContractVersionResponse>> getContractVersions(
            @PathVariable Long id,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        verifyReadableBy(contract, authentication, currentUser, "You do not have access to this contract's versions.");

        List<ContractVersion> snapshots = contractVersionRepository.findByContractIdOrderByVersionNumberDesc(id);
        if (snapshots.isEmpty()) {
            String creatorEmail = contract.getCreatedBy() != null
                    ? contract.getCreatedBy().getEmail()
                    : currentUser.getEmail();
            saveVersionSnapshot(contract, 1, creatorEmail);
            snapshots = contractVersionRepository.findByContractIdOrderByVersionNumberDesc(id);
        }

        List<ContractVersionResponse> versions = snapshots
                .stream()
                .map(ContractVersionResponse::from)
                .toList();
        return ResponseEntity.ok(versions);
    }

    @GetMapping("/{id}/diff")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<ContractDiffResponse> getContractDiff(
            @PathVariable Long id,
            @RequestParam int fromVersion,
            @RequestParam int toVersion,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        verifyReadableBy(contract, authentication, currentUser, "You do not have access to this contract's diff.");

        List<ContractVersion> versions = contractVersionRepository.findByContractIdOrderByVersionNumberDesc(id);
        ContractVersion fromSnapshot = findVersionOrThrow(versions, fromVersion);
        ContractVersion toSnapshot = findVersionOrThrow(versions, toVersion);

        List<DiffLine> diffLines = computeLineDiff(fromSnapshot.getContent(), toSnapshot.getContent());
        return ResponseEntity.ok(new ContractDiffResponse(id, fromVersion, toVersion, diffLines));
    }

    @PatchMapping("/{id}/deal-link")
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<ContractResponse> linkDeal(
            @PathVariable Long id,
            @Valid @RequestBody DealLinkRequest request,
            Authentication authentication
    ) {
        User currentUser = getCurrentUser(authentication);
        Contract contract = findContractOrThrow(id);

        verifyReadableBy(
                contract,
                authentication,
                currentUser,
                "You do not have permission to link a deal to this contract."
        );

        contract.setCrmDealId(trimOrNull(request.crmDealId()));
        contract.setCrmSource(trimOrNull(request.crmSource()));
        contract.setDealValue(request.dealValue());

        Contract updated = contractRepository.save(contract);
        return ResponseEntity.ok(ContractResponse.from(updated));
    }

    private User getCurrentUser(Authentication authentication) {
        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
    }

    private Contract findContractOrThrow(Long id) {
        return contractRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Contract not found."));
    }

    private Contract getModifiableContract(
            Long id,
            Authentication authentication,
            User currentUser,
            String actionVerb,
            String pastParticiple
    ) {
        Contract contract = findContractOrThrow(id);
        boolean isAdmin = hasRole(authentication, "ROLE_ADMIN");
        if (!isAdmin && !contract.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only the creator or an admin can " + actionVerb + " this contract."
            );
        }
        if (contract.getStatus() != ContractStatus.DRAFT && contract.getStatus() != ContractStatus.REJECTED) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only DRAFT or REJECTED contracts can be " + pastParticiple + "."
            );
        }
        return contract;
    }

    private void saveVersionSnapshot(Contract contract, int versionNumber, String createdByEmail) {
        contractVersionRepository.save(new ContractVersion(
                contract,
                versionNumber,
                contract.getTitle(),
                contract.getClientName(),
                contract.getContent(),
                createdByEmail
        ));
    }

    private void verifyReadableBy(
            Contract contract,
            Authentication authentication,
            User currentUser,
            String forbiddenMessage
    ) {
        boolean isPrivileged = hasRole(authentication, "ROLE_ADMIN") || hasRole(authentication, "ROLE_LEGAL");
        if (!isPrivileged && !contract.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, forbiddenMessage);
        }
    }

    private void applyContractFields(Contract contract, CreateContractRequest request) {
        contract.setTitle(request.title().trim());
        contract.setClientName(request.clientName().trim());
        contract.setContent(request.content().trim());
        if (request.renewalDate() != null) {
            contract.setRenewalDate(request.renewalDate());
        }
        if (request.expiryDate() != null) {
            contract.setExpiryDate(request.expiryDate());
        }
        if (request.crmDealId() != null) {
            contract.setCrmDealId(trimOrNull(request.crmDealId()));
        }
        if (request.crmSource() != null) {
            contract.setCrmSource(trimOrNull(request.crmSource()));
        }
        if (request.dealValue() != null) {
            contract.setDealValue(request.dealValue());
        }
    }

    private String trimOrNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private ContractVersion findVersionOrThrow(List<ContractVersion> versions, int versionNumber) {
        return versions.stream()
                .filter(v -> v.getVersionNumber() == versionNumber)
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Contract version " + versionNumber + " not found."
                ));
    }

    private List<DiffLine> computeLineDiff(String fromContent, String toContent) {
        String[] fromLines = (fromContent == null || fromContent.isEmpty())
                ? new String[0]
                : fromContent.split("\\R");
        String[] toLines = (toContent == null || toContent.isEmpty())
                ? new String[0]
                : toContent.split("\\R");

        int m = fromLines.length;
        int n = toLines.length;
        int[][] dp = new int[m + 1][n + 1];

        for (int i = m - 1; i >= 0; i--) {
            for (int j = n - 1; j >= 0; j--) {
                if (fromLines[i].equals(toLines[j])) {
                    dp[i][j] = dp[i + 1][j + 1] + 1;
                } else {
                    dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
                }
            }
        }

        List<DiffLine> diff = new ArrayList<>();
        int i = 0;
        int j = 0;
        while (i < m && j < n) {
            if (fromLines[i].equals(toLines[j])) {
                diff.add(new DiffLine("UNCHANGED", fromLines[i]));
                i++;
                j++;
            } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                diff.add(new DiffLine("REMOVED", fromLines[i]));
                i++;
            } else {
                diff.add(new DiffLine("ADDED", toLines[j]));
                j++;
            }
        }
        while (i < m) {
            diff.add(new DiffLine("REMOVED", fromLines[i++]));
        }
        while (j < n) {
            diff.add(new DiffLine("ADDED", toLines[j++]));
        }

        return diff;
    }

    private boolean isWithinRange(LocalDate date, LocalDate start, LocalDate end) {
        return date != null && !date.isBefore(start) && !date.isAfter(end);
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals(role));
    }
}
