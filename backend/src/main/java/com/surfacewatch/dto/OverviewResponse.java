package com.surfacewatch.dto;

public record OverviewResponse(
        long totalAssets,
        long shadowAssets,
        long totalApis,
        long undocumentedApis,
        long totalCves,
        long applicableCves,
        long filteredFalsePositives,
        long thirdPartyDependencies,
        long recentChanges,
        double averageRiskScore,
        double maxRiskScore,
        String aiProvider
) {
}
