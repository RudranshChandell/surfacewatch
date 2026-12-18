package com.surfacewatch.service;

import com.surfacewatch.dto.EvaluationResponse;
import com.surfacewatch.dto.GraphResponse;
import com.surfacewatch.dto.GraphResponse.GraphEdge;
import com.surfacewatch.dto.GraphResponse.GraphNode;
import com.surfacewatch.dto.OverviewResponse;
import com.surfacewatch.model.*;
import com.surfacewatch.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
@RequiredArgsConstructor
public class IntelligenceQueryService {

    private final AssetRepository assetRepository;
    private final ApiEndpointRepository apiEndpointRepository;
    private final TechnologyRepository technologyRepository;
    private final VulnerabilityFindingRepository vulnerabilityFindingRepository;
    private final ThirdPartyDependencyRepository thirdPartyDependencyRepository;
    private final ScanEventRepository scanEventRepository;
    private final AiJudgeService aiJudgeService;

    public OverviewResponse getOverview() {
        List<Asset> assets = assetRepository.findAll();
        long totalAssets = assets.size();
        long shadowAssets = assets.stream().filter(Asset::isShadowAsset).count();

        double avgRisk = assets.stream().mapToDouble(Asset::getRiskScore).average().orElse(0.0);
        double maxRisk = assets.stream().mapToDouble(Asset::getRiskScore).max().orElse(0.0);

        long totalApis = apiEndpointRepository.count();
        long undocumentedApis = apiEndpointRepository.findByDocumentedFalse().size();

        List<VulnerabilityFinding> vulns = vulnerabilityFindingRepository.findAll();
        long totalCves = vulns.size();
        long applicableCves = vulns.stream().filter(VulnerabilityFinding::isAiApplicable).count();
        long filteredFp = vulns.stream().filter(v -> v.getAiVerdict() == AiVerdict.LIKELY_FALSE_POSITIVE).count();

        long thirdParties = thirdPartyDependencyRepository.count();
        long recentChanges = scanEventRepository.count();

        return new OverviewResponse(
                totalAssets,
                shadowAssets,
                totalApis,
                undocumentedApis,
                totalCves,
                applicableCves,
                filteredFp,
                thirdParties,
                recentChanges,
                round1(avgRisk),
                round1(maxRisk),
                aiJudgeService.getConfiguredProvider()
        );
    }

    public EvaluationResponse getEvaluation() {
        List<Asset> assets = assetRepository.findAll();
        List<ApiEndpoint> apis = apiEndpointRepository.findAll();
        List<Technology> techs = technologyRepository.findAll();
        List<VulnerabilityFinding> vulns = vulnerabilityFindingRepository.findAll();
        List<ThirdPartyDependency> deps = thirdPartyDependencyRepository.findAll();

        long shadowCount = assets.stream().filter(Asset::isShadowAsset).count();
        long totalCves = vulns.size();
        long applicableCves = vulns.stream().filter(VulnerabilityFinding::isAiApplicable).count();
        long filteredFp = vulns.stream().filter(v -> v.getAiVerdict() == AiVerdict.LIKELY_FALSE_POSITIVE).count();
        long humanApproved = vulns.stream().filter(VulnerabilityFinding::isHumanApprovedForTicket).count();

        double fpReductionRate = totalCves == 0 ? 0.0 : round3((double) filteredFp / totalCves);

        List<Double> confidences = new ArrayList<>();
        long evidenceBacked = 0;

        for (Asset a : assets) {
            confidences.add(a.getAttributionConfidence());
            if (hasText(a.getAttributionEvidence())) evidenceBacked++;
        }
        for (ApiEndpoint a : apis) {
            confidences.add(a.getConfidence());
            if (hasText(a.getEvidence())) evidenceBacked++;
        }
        for (Technology t : techs) {
            confidences.add(t.getConfidence());
            if (hasText(t.getEvidence())) evidenceBacked++;
        }
        for (VulnerabilityFinding v : vulns) {
            confidences.add(v.getConfidence());
            if (hasText(v.getEvidence())) evidenceBacked++;
        }
        for (ThirdPartyDependency d : deps) {
            confidences.add(d.getConfidence());
            if (hasText(d.getEvidence())) evidenceBacked++;
        }

        double avgConfidence = confidences.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);

        return new EvaluationResponse(
                shadowCount,
                totalCves,
                applicableCves,
                filteredFp,
                fpReductionRate,
                round3(avgConfidence),
                evidenceBacked,
                humanApproved
        );
    }

    public GraphResponse getGraph() {
        List<GraphNode> nodes = new ArrayList<>();
        List<GraphEdge> edges = new ArrayList<>();

        String orgId = "org:aurum-bank";
        nodes.add(new GraphNode(
                orgId,
                "ORG",
                "Aurum Small Finance Bank",
                "Authorised Scope: aurum-bank-mock.in",
                "INFO",
                Map.of("domain", "aurum-bank-mock.in")
        ));

        List<Asset> assets = assetRepository.findAllByOrderByRiskScoreDesc();
        for (Asset asset : assets) {
            String assetNodeId = "asset:" + asset.getId();
            Map<String, Object> meta = new LinkedHashMap<>();
            meta.put("domain", asset.getDomain());
            meta.put("environment", asset.getEnvironment().name());
            meta.put("riskScore", asset.getRiskScore());
            meta.put("isShadowAsset", asset.isShadowAsset());
            meta.put("ipAddress", asset.getIpAddress() != null ? asset.getIpAddress() : "");
            nodes.add(new GraphNode(
                    assetNodeId,
                    asset.isShadowAsset() ? "SHADOW_ASSET" : "ASSET",
                    asset.getDomain(),
                    asset.getEnvironment().name() + " | Risk " + asset.getRiskScore(),
                    riskBucket(asset.getRiskScore()),
                    meta
            ));
            edges.add(new GraphEdge(
                    "edge:" + orgId + "->" + assetNodeId,
                    orgId,
                    assetNodeId,
                    asset.isShadowAsset() ? "SHADOW_ATTRIBUTED" : "OWNS"
            ));
        }

        List<Technology> techs = technologyRepository.findAll();
        for (Technology tech : techs) {
            String techNodeId = "tech:" + tech.getId();
            String assetNodeId = "asset:" + tech.getAssetId();
            Map<String, Object> meta = new LinkedHashMap<>();
            meta.put("product", tech.getProduct());
            meta.put("version", tech.getVersion());
            meta.put("category", tech.getCategory().name());
            meta.put("confidence", tech.getConfidence());
            nodes.add(new GraphNode(
                    techNodeId,
                    "TECHNOLOGY",
                    tech.getProduct() + " " + tech.getVersion(),
                    tech.getCategory().name(),
                    "INFO",
                    meta
            ));
            edges.add(new GraphEdge(
                    "edge:" + assetNodeId + "->" + techNodeId,
                    assetNodeId,
                    techNodeId,
                    "RUNS"
            ));
        }

        List<VulnerabilityFinding> vulns = vulnerabilityFindingRepository.findAll();
        for (VulnerabilityFinding vuln : vulns) {
            String vulnNodeId = "cve:" + vuln.getId();
            String sourceId = vuln.getTechnologyId() != null
                    ? "tech:" + vuln.getTechnologyId()
                    : "asset:" + vuln.getAssetId();
            Map<String, Object> meta = new LinkedHashMap<>();
            meta.put("cveId", vuln.getCveId());
            meta.put("cvssScore", vuln.getCvssScore());
            meta.put("epssScore", vuln.getEpssScore());
            meta.put("cisaKev", vuln.isCisaKev());
            meta.put("aiVerdict", vuln.getAiVerdict().name());
            meta.put("aiApplicable", vuln.isAiApplicable());
            nodes.add(new GraphNode(
                    vulnNodeId,
                    "CVE",
                    vuln.getCveId(),
                    vuln.getAiVerdict().name() + " | CVSS " + vuln.getCvssScore(),
                    vuln.getAiVerdict() == AiVerdict.LIKELY_FALSE_POSITIVE ? "FILTERED" : vuln.getSeverity().name(),
                    meta
            ));
            edges.add(new GraphEdge(
                    "edge:" + sourceId + "->" + vulnNodeId,
                    sourceId,
                    vulnNodeId,
                    vuln.getAiVerdict() == AiVerdict.LIKELY_FALSE_POSITIVE ? "FILTERED_FP" : "EXPOSED_TO"
            ));
        }

        List<ThirdPartyDependency> deps = thirdPartyDependencyRepository.findAll();
        for (ThirdPartyDependency dep : deps) {
            String depNodeId = "vendor:" + dep.getId();
            String assetNodeId = "asset:" + dep.getAssetId();
            Map<String, Object> meta = new LinkedHashMap<>();
            meta.put("vendorName", dep.getVendorName());
            meta.put("vendorType", dep.getVendorType().name());
            meta.put("hostOrPackage", dep.getHostOrPackage());
            meta.put("attackPathSummary", dep.getAttackPathSummary() != null ? dep.getAttackPathSummary() : "");
            nodes.add(new GraphNode(
                    depNodeId,
                    "THIRD_PARTY",
                    dep.getVendorName(),
                    dep.getVendorType().name() + " | " + dep.getHostOrPackage(),
                    dep.getRiskLevel().name(),
                    meta
            ));
            edges.add(new GraphEdge(
                    "edge:" + assetNodeId + "->" + depNodeId,
                    assetNodeId,
                    depNodeId,
                    "DEPENDS_ON"
            ));
        }

        return new GraphResponse(nodes, edges);
    }

    private String riskBucket(double riskScore) {
        if (riskScore >= 80.0) return "CRITICAL";
        if (riskScore >= 60.0) return "HIGH";
        if (riskScore >= 35.0) return "MEDIUM";
        return "LOW";
    }

    private boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    private double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private double round3(double value) {
        return Math.round(value * 1000.0) / 1000.0;
    }
}
