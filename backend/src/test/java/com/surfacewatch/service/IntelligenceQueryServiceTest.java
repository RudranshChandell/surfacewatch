package com.surfacewatch.service;

import com.surfacewatch.dto.EvaluationResponse;
import com.surfacewatch.dto.GraphResponse;
import com.surfacewatch.dto.OverviewResponse;
import com.surfacewatch.model.*;
import com.surfacewatch.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IntelligenceQueryServiceTest {

    @Mock
    private AssetRepository assetRepository;
    @Mock
    private ApiEndpointRepository apiEndpointRepository;
    @Mock
    private TechnologyRepository technologyRepository;
    @Mock
    private VulnerabilityFindingRepository vulnerabilityFindingRepository;
    @Mock
    private ThirdPartyDependencyRepository thirdPartyDependencyRepository;
    @Mock
    private ScanEventRepository scanEventRepository;
    @Mock
    private AiJudgeService aiJudgeService;

    private IntelligenceQueryService queryService;

    @BeforeEach
    void setUp() {
        queryService = new IntelligenceQueryService(
                assetRepository,
                apiEndpointRepository,
                technologyRepository,
                vulnerabilityFindingRepository,
                thirdPartyDependencyRepository,
                scanEventRepository,
                aiJudgeService
        );
    }

    @Test
    void overviewAndEvaluationComputeRealDatabaseMetrics() {
        Asset prod = Asset.builder()
                .id(1L).domain("legacy-pay.aurum-bank-mock.in").environment(EnvironmentType.PRODUCTION)
                .isShadowAsset(false).riskScore(80.0).attributionConfidence(0.95).attributionEvidence("CMDB").build();
        Asset shadow = Asset.builder()
                .id(2L).domain("promo-loans-2026.aurum-bank-mock.in").environment(EnvironmentType.UNKNOWN)
                .isShadowAsset(true).riskScore(40.0).attributionConfidence(0.85).attributionEvidence("TLS SAN").build();

        VulnerabilityFinding applicable = VulnerabilityFinding.builder()
                .id(10L).assetId(1L).domain(prod.getDomain()).cveId("CVE-2021-41773")
                .cvssScore(9.8).severity(Severity.CRITICAL).aiApplicable(true)
                .aiVerdict(AiVerdict.APPLICABLE).evidence("Apache/2.4.49").confidence(0.95)
                .humanApprovedForTicket(true).build();
        VulnerabilityFinding fp1 = VulnerabilityFinding.builder()
                .id(11L).assetId(1L).domain(prod.getDomain()).cveId("CVE-2023-38545")
                .cvssScore(9.8).severity(Severity.CRITICAL).aiApplicable(false)
                .aiVerdict(AiVerdict.LIKELY_FALSE_POSITIVE).evidence("No SOCKS5").confidence(0.80)
                .humanApprovedForTicket(false).build();

        when(assetRepository.findAll()).thenReturn(List.of(prod, shadow));
        when(apiEndpointRepository.count()).thenReturn(10L);
        when(apiEndpointRepository.findByDocumentedFalse()).thenReturn(List.of(new ApiEndpoint(), new ApiEndpoint()));
        when(vulnerabilityFindingRepository.findAll()).thenReturn(List.of(applicable, fp1));
        when(thirdPartyDependencyRepository.count()).thenReturn(6L);
        when(scanEventRepository.count()).thenReturn(3L);
        when(aiJudgeService.getConfiguredProvider()).thenReturn("mock");

        OverviewResponse overview = queryService.getOverview();
        assertThat(overview.totalAssets()).isEqualTo(2);
        assertThat(overview.shadowAssets()).isEqualTo(1);
        assertThat(overview.undocumentedApis()).isEqualTo(2);
        assertThat(overview.totalCves()).isEqualTo(2);
        assertThat(overview.applicableCves()).isEqualTo(1);
        assertThat(overview.filteredFalsePositives()).isEqualTo(1);
        assertThat(overview.averageRiskScore()).isEqualTo(60.0);
        assertThat(overview.maxRiskScore()).isEqualTo(80.0);

        when(apiEndpointRepository.findAll()).thenReturn(List.of());
        when(technologyRepository.findAll()).thenReturn(List.of());
        when(thirdPartyDependencyRepository.findAll()).thenReturn(List.of());

        EvaluationResponse eval = queryService.getEvaluation();
        assertThat(eval.shadowAssetDetectionCount()).isEqualTo(1);
        assertThat(eval.falsePositiveReductionRate()).isEqualTo(0.5);
        assertThat(eval.totalEvidenceBackedFindings()).isEqualTo(4);
        assertThat(eval.humanApprovedTickets()).isEqualTo(1);
    }

    @Test
    void graphBuildsOrgAssetTechCveAndThirdPartyRelationships() {
        Asset asset = Asset.builder()
                .id(1L).domain("legacy-pay.aurum-bank-mock.in").environment(EnvironmentType.PRODUCTION)
                .isShadowAsset(false).riskScore(90.0).build();
        Technology tech = Technology.builder()
                .id(2L).assetId(1L).domain(asset.getDomain()).product("Apache HTTP Server")
                .version("2.4.49").category(TechCategory.WEB_SERVER).confidence(0.98).build();
        VulnerabilityFinding vuln = VulnerabilityFinding.builder()
                .id(3L).assetId(1L).technologyId(2L).domain(asset.getDomain()).cveId("CVE-2021-41773")
                .cvssScore(9.8).severity(Severity.CRITICAL).aiApplicable(true)
                .aiVerdict(AiVerdict.APPLICABLE).build();
        ThirdPartyDependency dep = ThirdPartyDependency.builder()
                .id(4L).assetId(1L).domain(asset.getDomain()).vendorName("Razorpay SDK")
                .vendorType(VendorType.PAYMENT).hostOrPackage("checkout.razorpay.com")
                .riskLevel(Severity.CRITICAL).build();

        when(assetRepository.findAllByOrderByRiskScoreDesc()).thenReturn(List.of(asset));
        when(technologyRepository.findAll()).thenReturn(List.of(tech));
        when(vulnerabilityFindingRepository.findAll()).thenReturn(List.of(vuln));
        when(thirdPartyDependencyRepository.findAll()).thenReturn(List.of(dep));

        GraphResponse graph = queryService.getGraph();
        assertThat(graph.nodes()).hasSize(5); // ORG + ASSET + TECH + CVE + THIRD_PARTY
        assertThat(graph.edges()).hasSize(4);
    }
}
