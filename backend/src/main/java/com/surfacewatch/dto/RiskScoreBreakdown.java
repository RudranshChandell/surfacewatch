package com.surfacewatch.dto;

public record RiskScoreBreakdown(
        double totalScore,
        double environmentExposureScore,
        double cveScore,
        double apiExposureScore,
        double shadowAssetPenalty,
        double thirdPartyRiskScore,
        int applicableOrReviewCves,
        int filteredFalsePositiveCves,
        String explanation
) {
}
