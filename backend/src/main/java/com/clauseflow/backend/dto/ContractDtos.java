package com.clauseflow.backend.dto;

import com.clauseflow.backend.entity.Contract;
import com.clauseflow.backend.entity.ContractStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public class ContractDtos {

    public record CreateContractRequest(
            @NotBlank(message = "Title is required.")
            @Size(max = 255, message = "Title must be at most 255 characters.")
            String title,

            @NotBlank(message = "Client name is required.")
            @Size(max = 255, message = "Client name must be at most 255 characters.")
            String clientName,

            @NotBlank(message = "Contract content is required.")
            String content,

            LocalDate renewalDate,
            LocalDate expiryDate,

            @Size(max = 100, message = "CRM deal ID must be at most 100 characters.")
            String crmDealId,

            @Size(max = 50, message = "CRM source must be at most 50 characters.")
            String crmSource,

            @DecimalMin(value = "0.0", inclusive = true, message = "Deal value must be non-negative.")
            BigDecimal dealValue
    ) {}

    public record DealLinkRequest(
            @Size(max = 100, message = "CRM deal ID must be at most 100 characters.")
            String crmDealId,

            @Size(max = 50, message = "CRM source must be at most 50 characters.")
            String crmSource,

            @DecimalMin(value = "0.0", inclusive = true, message = "Deal value must be non-negative.")
            BigDecimal dealValue
    ) {}

    public record ReviewContractRequest(
            @NotBlank(message = "Decision is required (APPROVED or REJECTED).")
            String decision,

            String comment
    ) {}

    public record ContractResponse(
            Long id,
            String title,
            String clientName,
            String content,
            ContractStatus status,
            String createdByEmail,
            String reviewedByEmail,
            String reviewComment,
            LocalDate renewalDate,
            LocalDate expiryDate,
            String crmDealId,
            String crmSource,
            BigDecimal dealValue,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static ContractResponse from(Contract contract) {
            return new ContractResponse(
                    contract.getId(),
                    contract.getTitle(),
                    contract.getClientName(),
                    contract.getContent(),
                    contract.getStatus(),
                    contract.getCreatedBy().getEmail(),
                    contract.getReviewedBy() != null ? contract.getReviewedBy().getEmail() : null,
                    contract.getReviewComment(),
                    contract.getRenewalDate(),
                    contract.getExpiryDate(),
                    contract.getCrmDealId(),
                    contract.getCrmSource(),
                    contract.getDealValue(),
                    contract.getCreatedAt(),
                    contract.getUpdatedAt()
            );
        }
    }
}
