package com.clauseflow.backend.dto;

import java.util.List;

public class ContractRiskDtos {

    public record AnalyzedClause(
            String id,
            Long contractId,
            String section,
            String title,
            String risk,
            String text,
            String reason,
            String plainExplanation,
            List<String> keywords,
            Integer paymentDays,
            Integer noticeDays,
            Boolean hasLiabilityCap
    ) {}

    public record ContractRiskAnalysisResponse(
            Long contractId,
            String contractTitle,
            int overallRiskScore,
            int highRiskCount,
            int mediumRiskCount,
            int lowRiskCount,
            String analysisSource,
            List<AnalyzedClause> clauses
    ) {}
}
