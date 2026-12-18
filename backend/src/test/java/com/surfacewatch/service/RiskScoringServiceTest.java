package com.surfacewatch.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.surfacewatch.dto.RiskScoreBreakdown;
import com.surfacewatch.model.*;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RiskScoringServiceTest {

    private final RiskScoringService riskScoringService = new RiskScoringService(new ObjectMapper());

    @Test
    void likelyFalsePositiveCveDoesNotInflateNumericRiskScore() {
        Asset asset = Asset.builder()
                .id(1L)
                .domain("netbanking.aurum-bank-mock.in")
                .environment(EnvironmentType.PRODUCTION)
                .cdnWaf("Akamai Kona WAF")
                .isShadowAsset(false)
                .build();

        VulnerabilityFinding falsePositive = VulnerabilityFinding.builder()
                .id(10L)
                .assetId(1L)
                .cveId("CVE-2021-44228")
                .cvssScore(10.0)
                .epssScore(0.97)
                .cisaKev(true)
                .aiApplicable(false)
                .aiVerdict(AiVerdict.LIKELY_FALSE_POSITIVE)
                .build();

        RiskScoreBreakdown withoutCves = riskScoringService.calculateScore(asset, List.of(), List.of(), List.of());
        RiskScoreBreakdown withFalsePositive = riskScoringService.calculateScore(asset, List.of(falsePositive), List.of(), List.of());

        assertThat(withFalsePositive.totalScore()).isEqualTo(withoutCves.totalScore());
        assertThat(withFalsePositive.cveScore()).isEqualTo(0.0);
        assertThat(withFalsePositive.filteredFalsePositiveCves()).isEqualTo(1);
    }

    @Test
    void deterministicScoreCombinesKevCveUndocumentedApiShadowPenaltyAndThirdPartyRisk() {
        Asset legacyShadow = Asset.builder()
                .id(2L)
                .domain("legacy-promo.aurum-bank-mock.in")
                .environment(EnvironmentType.PRODUCTION)
                .cdnWaf("None (Direct)")
                .isShadowAsset(true)
                .build();

        VulnerabilityFinding kevCritical = VulnerabilityFinding.builder()
                .id(11L)
                .assetId(2L)
                .cveId("CVE-2021-41773")
                .cvssScore(9.8)
                .epssScore(0.94)
                .cisaKev(true)
                .aiApplicable(true)
                .aiVerdict(AiVerdict.APPLICABLE)
                .build();

        ApiEndpoint leakedApi = ApiEndpoint.builder()
                .id(21L)
                .assetId(2L)
                .path("/internal/v1/kyc-debug")
                .authRequired(false)
                .documented(false)
                .exposure(ApiExposure.INTERNAL_LEAKED)
                .build();

        ThirdPartyDependency criticalVendor = ThirdPartyDependency.builder()
                .id(31L)
                .assetId(2L)
                .vendorName("Razorpay SDK")
                .riskLevel(Severity.CRITICAL)
                .build();

        RiskScoreBreakdown firstRun = riskScoringService.calculateScore(
                legacyShadow, List.of(kevCritical), List.of(leakedApi), List.of(criticalVendor));
        RiskScoreBreakdown secondRun = riskScoringService.calculateScore(
                legacyShadow, List.of(kevCritical), List.of(leakedApi), List.of(criticalVendor));

        assertThat(firstRun).isEqualTo(secondRun);
        assertThat(firstRun.environmentExposureScore()).isEqualTo(27.0); // 18 prod + 5 legacy + 4 no WAF
        assertThat(firstRun.shadowAssetPenalty()).isEqualTo(15.0);
        assertThat(firstRun.cveScore()).isGreaterThan(35.0);
        assertThat(firstRun.apiExposureScore()).isEqualTo(14.0); // 6 undocumented + 8 internal leaked
        assertThat(firstRun.thirdPartyRiskScore()).isEqualTo(8.0);
        assertThat(firstRun.totalScore()).isEqualTo(100.0); // capped deterministically at 100.0
    }
}
