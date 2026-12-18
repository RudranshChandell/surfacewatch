package com.surfacewatch.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.surfacewatch.dto.RiskScoreBreakdown;
import com.surfacewatch.model.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class RiskScoringService {

    private final ObjectMapper objectMapper;

    public RiskScoreBreakdown calculateScore(
            Asset asset,
            List<VulnerabilityFinding> vulnerabilities,
            List<ApiEndpoint> apiEndpoints,
            List<ThirdPartyDependency> dependencies) {

        double envScore = computeEnvironmentScore(asset);
        double shadowPenalty = asset.isShadowAsset() ? 15.0 : 0.0;

        double cveScore = 0.0;
        int countedCves = 0;
        int filteredFalsePositives = 0;
        if (vulnerabilities != null) {
            for (VulnerabilityFinding vuln : vulnerabilities) {
                if (vuln.getAiVerdict() == AiVerdict.LIKELY_FALSE_POSITIVE) {
                    filteredFalsePositives++;
                    continue;
                }
                countedCves++;
                double perCve = (vuln.getCvssScore() * 1.8)
                        + (vuln.getEpssScore() * 12.0)
                        + (vuln.isCisaKev() ? 14.0 : 0.0);
                cveScore += perCve;
            }
        }
        cveScore = Math.min(42.0, round1(cveScore));

        double apiScore = 0.0;
        if (apiEndpoints != null) {
            for (ApiEndpoint api : apiEndpoints) {
                if (!api.isDocumented()) {
                    apiScore += 6.0;
                }
                if (!api.isAuthRequired() && api.getExposure() == ApiExposure.EXTERNAL) {
                    apiScore += 6.0;
                }
                if (api.getExposure() == ApiExposure.INTERNAL_LEAKED) {
                    apiScore += 8.0;
                }
            }
        }
        apiScore = Math.min(20.0, round1(apiScore));

        double thirdPartyScore = 0.0;
        if (dependencies != null) {
            for (ThirdPartyDependency dep : dependencies) {
                thirdPartyScore += switch (dep.getRiskLevel()) {
                    case CRITICAL -> 8.0;
                    case HIGH -> 5.0;
                    case MEDIUM -> 2.0;
                    case LOW -> 0.5;
                };
            }
        }
        thirdPartyScore = Math.min(15.0, round1(thirdPartyScore));

        double total = clamp(round1(envScore + cveScore + apiScore + shadowPenalty + thirdPartyScore), 0.0, 100.0);

        String explanation = String.format(Locale.ROOT,
                "Env/exposure=%.1f + CVEs=%.1f (%d counted, %d FP filtered) + APIs=%.1f + Shadow=%.1f + ThirdParty=%.1f => %.1f/100",
                envScore, cveScore, countedCves, filteredFalsePositives, apiScore, shadowPenalty, thirdPartyScore, total);

        return new RiskScoreBreakdown(
                total,
                round1(envScore),
                cveScore,
                apiScore,
                shadowPenalty,
                thirdPartyScore,
                countedCves,
                filteredFalsePositives,
                explanation
        );
    }

    public String toJson(RiskScoreBreakdown breakdown) {
        try {
            return objectMapper.writeValueAsString(breakdown);
        } catch (JsonProcessingException ex) {
            return "{\"totalScore\":" + breakdown.totalScore() + "}";
        }
    }

    private double computeEnvironmentScore(Asset asset) {
        EnvironmentType env = asset.getEnvironment() == null ? EnvironmentType.UNKNOWN : asset.getEnvironment();
        double score = switch (env) {
            case PRODUCTION -> 18.0;
            case UAT -> 12.0;
            case QA -> 10.0;
            case DEV -> 9.0;
            case TESTING -> 8.0;
            case SANDBOX -> 6.0;
            case UNKNOWN -> 10.0;
        };

        String domain = asset.getDomain() == null ? "" : asset.getDomain().toLowerCase(Locale.ROOT);
        if (domain.contains("legacy")) {
            score += 5.0;
        }

        String waf = asset.getCdnWaf() == null ? "" : asset.getCdnWaf().toLowerCase(Locale.ROOT);
        if (waf.isBlank() || waf.contains("none") || waf.contains("direct")) {
            score += 4.0;
        }

        return Math.min(27.0, score);
    }

    private double clamp(double value, double min, double max) {
        return Math.max(min, Math.min(max, value));
    }

    private double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
