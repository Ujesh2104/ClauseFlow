package com.clauseflow.backend.dto;

public record AiAnalysisResponse(
        Long contractId,
        String feature,
        String result
) {}

