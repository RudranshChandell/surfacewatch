package com.surfacewatch.dto;

public record EvaluationResponse(
        long shadowAssetDetectionCount,
        long totalCves,
        long applicableCves,
        long filteredFalsePositives,
        double falsePositiveReductionRate,
        double averageConfidenceScore,
        long totalEvidenceBackedFindings,
        long humanApprovedTickets
) {
}
