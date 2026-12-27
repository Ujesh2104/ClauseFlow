package com.clauseflow.backend.controller;

import com.clauseflow.backend.dto.ContractRiskDtos.ContractRiskAnalysisResponse;
import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.User;
import com.clauseflow.backend.repository.ContractRepository;
import com.clauseflow.backend.repository.UserRepository;
import com.clauseflow.backend.service.ContractRiskService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/contracts/{id}/risk-analysis")
public class RiskLensController {

    private final ContractRepository contractRepository;
    private final UserRepository userRepository;
    private final ContractRiskService contractRiskService;

    public RiskLensController(
            ContractRepository contractRepository,
            UserRepository userRepository,
            ContractRiskService contractRiskService
    ) {
        this.contractRepository = contractRepository;
        this.userRepository = userRepository;
        this.contractRiskService = contractRiskService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<ContractRiskAnalysisResponse> getRiskAnalysis(
            @PathVariable Long id,
            @RequestParam(defaultValue = "auto") String mode,
            Authentication authentication
    ) {
        Contract contract = findContractAndCheckAccess(id, authentication);
        boolean tryAi = !"rules".equalsIgnoreCase(mode);
        ContractRiskAnalysisResponse response = contractRiskService.analyzeContract(contract, tryAi, false);
        return ResponseEntity.ok(response);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SALES', 'LEGAL', 'ADMIN')")
    public ResponseEntity<ContractRiskAnalysisResponse> reanalyzeRisk(
            @PathVariable Long id,
            Authentication authentication
    ) {
        Contract contract = findContractAndCheckAccess(id, authentication);
        ContractRiskAnalysisResponse response = contractRiskService.analyzeContract(contract, true, true);
        return ResponseEntity.ok(response);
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
