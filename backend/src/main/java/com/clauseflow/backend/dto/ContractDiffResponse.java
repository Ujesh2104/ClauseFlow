package com.clauseflow.backend.dto;

import java.util.List;

public record ContractDiffResponse(
        Long contractId,
        int fromVersion,
        int toVersion,
        List<DiffLine> lines
) {
    public record DiffLine(String type, String text) {}
}
