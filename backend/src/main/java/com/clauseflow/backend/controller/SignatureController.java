package com.clauseflow.backend.controller;

import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.SignatureRequest;
import com.clauseflow.backend.entity.User;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.SignatureRequestRepository;
import com.clauseflow.backend.repository.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/contracts/{contractId}/signatures")
public class SignatureController {

    private final SignatureRequestRepository signatureRequestRepository;
    private final ContractRepository contractRepository;
    private final UserRepository userRepository;

    public SignatureController(
            SignatureRequestRepository signatureRequestRepository,
            ContractRepository contractRepository,
            UserRepository userRepository
    ) {
        this.signatureRequestRepository = signatureRequestRepository;
        this.contractRepository = contractRepository;
        this.userRepository = userRepository;
    }

    public record CreateSignatureRequest(
            @NotBlank(message = "Signer name is required.")
            @Size(max = 255, message = "Signer name must be at most 255 characters.")
            String signerName,

            @NotBlank(message = "Signer email is required.")
            @Email(message = "Invalid signer email format.")
            @Size(max = 255, message = "Signer email must be at most 255 characters.")
            String signerEmail
    ) {}

    public record SignatureResponse(
            Long id,
            Long contractId,
            String signerName,
            String signerEmail,
            String status,
            String requestedByEmail,
            Instant signedAt,
            Instant createdAt
    ) {
        public static SignatureResponse from(SignatureRequest request) {
            return new SignatureResponse(
                    request.getId(),
                    request.getContract().getId(),
                    request.getSignerName(),
                    request.getSignerEmail(),
                    request.getStatus(),
                    request.getRequestedByEmail(),
                    request.getSignedAt(),
                    request.getCreatedAt()
            );
        }
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<SignatureResponse> createSignatureRequest(
            @PathVariable Long contractId,
            @Valid @RequestBody CreateSignatureRequest request,
            Authentication authentication
    ) {
        Contract contract = findContractAndCheckAccess(contractId, authentication);

        SignatureRequest signatureRequest = new SignatureRequest();
        signatureRequest.setContract(contract);
        signatureRequest.setSignerName(request.signerName().trim());
        signatureRequest.setSignerEmail(request.signerEmail().trim().toLowerCase());
        signatureRequest.setStatus("PENDING");
        signatureRequest.setRequestedByEmail(authentication.getName());

        SignatureRequest saved = signatureRequestRepository.save(signatureRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(SignatureResponse.from(saved));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<List<SignatureResponse>> listSignatureRequests(
            @PathVariable Long contractId,
            Authentication authentication
    ) {
        findContractAndCheckAccess(contractId, authentication);

        List<SignatureResponse> signatures = signatureRequestRepository
                .findByContractIdOrderByCreatedAtDesc(contractId)
                .stream()
                .map(SignatureResponse::from)
                .toList();
        return ResponseEntity.ok(signatures);
    }

    @PatchMapping("/{signatureId}/sign")
    @PreAuthorize("hasAnyRole('LEGAL', 'ADMIN')")
    public ResponseEntity<SignatureResponse> markAsSigned(
            @PathVariable Long contractId,
            @PathVariable Long signatureId
    ) {
        if (!contractRepository.existsById(contractId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Contract not found.");
        }

        SignatureRequest signatureRequest = signatureRequestRepository.findById(signatureId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Signature request not found."));

        if (!signatureRequest.getContract().getId().equals(contractId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Signature request not found for this contract.");
        }

        if ("SIGNED".equalsIgnoreCase(signatureRequest.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Signature request is already signed.");
        }

        signatureRequest.setStatus("SIGNED");
        signatureRequest.setSignedAt(Instant.now());

        SignatureRequest updated = signatureRequestRepository.save(signatureRequest);
        return ResponseEntity.ok(SignatureResponse.from(updated));
    }

    private Contract findContractAndCheckAccess(Long contractId, Authentication authentication) {
        Contract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Contract not found."));

        boolean isPrivileged = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_LEGAL"));

        if (!isPrivileged) {
            User currentUser = userRepository.findByEmail(authentication.getName())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
            if (!contract.getCreatedBy().getId().equals(currentUser.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You do not have access to this contract's signatures."
                );
            }
        }

        return contract;
    }
}
