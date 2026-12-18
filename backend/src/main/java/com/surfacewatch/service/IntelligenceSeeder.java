package com.surfacewatch.service;

import com.surfacewatch.dto.RiskScoreBreakdown;
import com.surfacewatch.model.*;
import com.surfacewatch.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Component
@Order(2)
@Profile("!test")
@RequiredArgsConstructor
public class IntelligenceSeeder implements CommandLineRunner {

    private final AssetRepository assetRepository;
    private final ApiEndpointRepository apiEndpointRepository;
    private final TechnologyRepository technologyRepository;
    private final VulnerabilityFindingRepository vulnerabilityFindingRepository;
    private final ThirdPartyDependencyRepository thirdPartyDependencyRepository;
    private final AiJudgeService aiJudgeService;
    private final RiskScoringService riskScoringService;

    @Override
    public void run(String... args) {
        List<Asset> assets = assetRepository.findAll();
        if (assets.isEmpty()) {
            return;
        }

        Map<String, Asset> byDomain = assets.stream()
                .collect(Collectors.toMap(Asset::getDomain, Function.identity(), (a, b) -> a));

        boolean seededAny = false;
        if (apiEndpointRepository.count() == 0) {
            seedApiEndpoints(byDomain);
            seededAny = true;
        }
        if (technologyRepository.count() == 0) {
            seedTechnologies(byDomain);
            seededAny = true;
        }
        if (vulnerabilityFindingRepository.count() == 0) {
            seedVulnerabilities(byDomain);
            seededAny = true;
        }
        if (thirdPartyDependencyRepository.count() == 0) {
            seedThirdParties(byDomain);
            seededAny = true;
        }

        if (seededAny || assets.stream().anyMatch(a -> a.getRiskBreakdownJson() == null)) {
            recomputeAllAssetRiskScores();
        }
    }

    public void recomputeAllAssetRiskScores() {
        List<Asset> assets = assetRepository.findAll();
        for (Asset asset : assets) {
            List<VulnerabilityFinding> vulns = vulnerabilityFindingRepository.findByAssetId(asset.getId());
            List<ApiEndpoint> apis = apiEndpointRepository.findByAssetId(asset.getId());
            List<ThirdPartyDependency> deps = thirdPartyDependencyRepository.findByAssetId(asset.getId());
            RiskScoreBreakdown breakdown = riskScoringService.calculateScore(asset, vulns, apis, deps);
            asset.setRiskScore(breakdown.totalScore());
            asset.setRiskBreakdownJson(riskScoringService.toJson(breakdown));
        }
        assetRepository.saveAll(assets);
        log.info("Recomputed deterministic risk scores for {} assets.", assets.size());
    }

    private void seedApiEndpoints(Map<String, Asset> byDomain) {
        Asset www = byDomain.get("www.aurum-bank-mock.in");
        Asset netbanking = byDomain.get("netbanking.aurum-bank-mock.in");
        Asset api = byDomain.get("api.aurum-bank-mock.in");
        Asset uatApi = byDomain.get("uat-api.aurum-bank-mock.in");
        Asset devPortal = byDomain.get("dev-portal.aurum-bank-mock.in");
        Asset legacyPay = byDomain.get("legacy-pay.aurum-bank-mock.in");
        Asset sandbox = byDomain.get("sandbox-openbanking.aurum-bank-mock.in");
        Asset promo = byDomain.get("promo-loans-2026.aurum-bank-mock.in");

        if (api == null || uatApi == null || legacyPay == null) {
            return;
        }

        List<ApiEndpoint> endpoints = List.of(
                api(api, "/v2/accounts/balance", "GET", ApiProtocol.REST, "v2", true, true, ApiExposure.EXTERNAL,
                        "OpenAPI 3.0 schema & gateway route header", 0.96),
                api(api, "/v2/payments/imps", "POST", ApiProtocol.REST, "v2", true, true, ApiExposure.EXTERNAL,
                        "OpenAPI 3.0 schema; OAuth2 bearer required", 0.95),
                api(uatApi, "/internal/v1/kyc-debug", "GET", ApiProtocol.REST, "v1", false, false, ApiExposure.INTERNAL_LEAKED,
                        "Exposed in client JS bundle on uat-api; returns HTTP 200 metadata without auth header", 0.92),
                api(api, "/graphql", "POST", ApiProtocol.GRAPHQL, "v1", false, false, ApiExposure.EXTERNAL,
                        "GraphQL introspection enabled externally; absent from published OpenAPI catalog", 0.94),
                api(legacyPay, "/soap/v1/legacy-neft", "POST", ApiProtocol.SOAP, "v1", true, true, ApiExposure.PARTNER,
                        "Publicly reachable WSDL discovered at ?wsdl", 0.89),
                api(legacyPay, "/cgi-bin/status", "GET", ApiProtocol.REST, "v1", false, false, ApiExposure.EXTERNAL,
                        "Legacy CGI status probe detected in passive crawl archive", 0.85),
                api(netbanking, "/v1/auth/otp/verify", "POST", ApiProtocol.REST, "v1", true, true, ApiExposure.EXTERNAL,
                        "Netbanking login workflow XHR observation", 0.97),
                api(devPortal, "/swagger/v1/openapi.json", "GET", ApiProtocol.REST, "v1", false, true, ApiExposure.EXTERNAL,
                        "Public Swagger UI specification reachable from internet", 0.93),
                api(sandbox, "/sandbox/v1/aisp/accounts", "GET", ApiProtocol.REST, "v1", true, true, ApiExposure.PARTNER,
                        "Open Banking developer sandbox catalog", 0.96),
                api(promo != null ? promo : www, "/api/lead-capture", "POST", ApiProtocol.REST, "v1", false, false, ApiExposure.EXTERNAL,
                        "Form POST target extracted from shadow loan campaign HTML", 0.86)
        );
        apiEndpointRepository.saveAll(endpoints);
        log.info("Seeded {} API endpoints.", endpoints.size());
    }

    private void seedTechnologies(Map<String, Asset> byDomain) {
        Asset www = byDomain.get("www.aurum-bank-mock.in");
        Asset netbanking = byDomain.get("netbanking.aurum-bank-mock.in");
        Asset api = byDomain.get("api.aurum-bank-mock.in");
        Asset uatApi = byDomain.get("uat-api.aurum-bank-mock.in");
        Asset devPortal = byDomain.get("dev-portal.aurum-bank-mock.in");
        Asset legacyPay = byDomain.get("legacy-pay.aurum-bank-mock.in");
        Asset sandbox = byDomain.get("sandbox-openbanking.aurum-bank-mock.in");
        Asset promo = byDomain.get("promo-loans-2026.aurum-bank-mock.in");

        if (api == null || legacyPay == null || uatApi == null) {
            return;
        }

        List<Technology> techs = List.of(
                tech(www, "Nginx", "1.24.0", TechCategory.WEB_SERVER, "HTTP response header Server: nginx/1.24.0", 0.95),
                tech(www, "Next.js", "14.2.5", TechCategory.FRAMEWORK, "HTML meta & /_next/static asset signatures", 0.94),
                tech(netbanking, "Apache Log4j", "2.14.1", TechCategory.LIBRARY, "JAR manifest leak in historical error bundle (WAF-protected)", 0.78),
                tech(netbanking, "Spring Boot", "3.2.4", TechCategory.FRAMEWORK, "X-Application-Context signature & cookie conventions", 0.90),
                tech(api, "Spring Boot", "3.3.1", TechCategory.FRAMEWORK, "Standard ProblemDetail JSON error schema", 0.91),
                tech(api, "libcurl", "8.2.0", TechCategory.LIBRARY, "Diagnostic User-Agent observed in partner callback", 0.80),
                tech(uatApi, "Spring Framework", "5.3.17", TechCategory.FRAMEWORK, "Whitelabel response fingerprint on UAT API", 0.89),
                tech(devPortal, "Node.js", "20.11.0", TechCategory.RUNTIME, "X-Powered-By header on dev portal", 0.87),
                tech(legacyPay, "Apache HTTP Server", "2.4.49", TechCategory.WEB_SERVER, "HTTP Server: Apache/2.4.49 (Unix) banner", 0.98),
                tech(legacyPay, "OpenSSL", "3.0.4", TechCategory.RUNTIME, "TLS ServerHello ALPN/cipher fingerprint & Server banner", 0.93),
                tech(sandbox, "jQuery", "3.4.1", TechCategory.LIBRARY, "Static script tag /assets/jquery-3.4.1.min.js", 0.96),
                tech(promo != null ? promo : www, "WordPress", "6.4.2", TechCategory.CMS, "HTML generator tag & /wp-content/ paths", 0.92)
        );
        technologyRepository.saveAll(techs);
        log.info("Seeded {} technologies.", techs.size());
    }

    private void seedVulnerabilities(Map<String, Asset> byDomain) {
        List<Technology> allTechs = technologyRepository.findAll();
        Map<String, Technology> techByKey = allTechs.stream()
                .collect(Collectors.toMap(
                        t -> t.getDomain() + "|" + t.getProduct(),
                        Function.identity(),
                        (a, b) -> a
                ));

        List<VulnerabilityFinding> drafts = List.of(
                vuln(byDomain.get("legacy-pay.aurum-bank-mock.in"),
                        techByKey.get("legacy-pay.aurum-bank-mock.in|Apache HTTP Server"),
                        "CVE-2021-41773", "Apache HTTP Server Path Traversal & RCE",
                        9.8, 0.94, true, Severity.CRITICAL,
                        "Matched Server: Apache/2.4.49 with reachable /cgi-bin/ path on internet-facing legacy payment host", 0.96),
                vuln(byDomain.get("legacy-pay.aurum-bank-mock.in"),
                        techByKey.get("legacy-pay.aurum-bank-mock.in|OpenSSL"),
                        "CVE-2022-3602", "OpenSSL X.509 Email Address 4-byte Buffer Overflow",
                        7.5, 0.31, false, Severity.HIGH,
                        "OpenSSL 3.0.4 fingerprint exposed on legacy payment TLS terminator nearing cert expiry", 0.84),
                vuln(byDomain.get("uat-api.aurum-bank-mock.in"),
                        techByKey.get("uat-api.aurum-bank-mock.in|Spring Framework"),
                        "CVE-2022-22965", "Spring4Shell Remote Code Execution (JDK 9+)",
                        9.8, 0.88, true, Severity.CRITICAL,
                        "Spring Framework 5.3.17 on direct internet-facing UAT endpoint with no WAF", 0.90),
                vuln(byDomain.get("dev-portal.aurum-bank-mock.in"),
                        techByKey.get("dev-portal.aurum-bank-mock.in|Node.js"),
                        "CVE-2023-44487", "HTTP/2 Rapid Reset Denial of Service",
                        7.5, 0.71, true, Severity.HIGH,
                        "Direct HTTP/2 listener on dev-portal without CDN/WAF rate limiting", 0.86),
                vuln(byDomain.get("netbanking.aurum-bank-mock.in"),
                        techByKey.get("netbanking.aurum-bank-mock.in|Apache Log4j"),
                        "CVE-2021-44228", "Apache Log4j2 JNDI Remote Code Execution (Log4Shell)",
                        10.0, 0.97, true, Severity.CRITICAL,
                        "Log4j 2.14.1 signature flagged in legacy stack trace, fronted by Akamai Kona WAF", 0.79),
                vuln(byDomain.get("api.aurum-bank-mock.in"),
                        techByKey.get("api.aurum-bank-mock.in|libcurl"),
                        "CVE-2023-38545", "curl SOCKS5 Heap Buffer Overflow",
                        9.8, 0.42, false, Severity.CRITICAL,
                        "libcurl 8.2.0 observed in outbound partner webhook user-agent behind Cloudflare WAF", 0.75),
                vuln(byDomain.get("sandbox-openbanking.aurum-bank-mock.in"),
                        techByKey.get("sandbox-openbanking.aurum-bank-mock.in|jQuery"),
                        "CVE-2020-11023", "jQuery Cross-Site Scripting in HTML Prefilter",
                        6.1, 0.15, false, Severity.MEDIUM,
                        "Static jQuery 3.4.1 asset served on read-only Open Banking documentation sandbox", 0.88)
        );

        for (VulnerabilityFinding draft : drafts) {
            if (draft.getAssetId() == null) {
                continue;
            }
            Asset asset = byDomain.get(draft.getDomain());
            Technology tech = allTechs.stream()
                    .filter(t -> t.getId().equals(draft.getTechnologyId()))
                    .findFirst()
                    .orElse(null);

            AiJudgeService.AiJudgment judgment = aiJudgeService.judgeApplicability(draft, asset, tech);
            draft.setAiApplicable(judgment.applicable());
            draft.setAiVerdict(judgment.verdict());
            draft.setAiReasoning(judgment.reasoning());
        }

        vulnerabilityFindingRepository.saveAll(
                drafts.stream().filter(d -> d.getAssetId() != null).toList()
        );
        log.info("Seeded {} vulnerability findings with AI applicability verdicts.", drafts.size());
    }

    private void seedThirdParties(Map<String, Asset> byDomain) {
        List<ThirdPartyDependency> deps = List.of(
                thirdParty(byDomain.get("www.aurum-bank-mock.in"), "Cloudflare", VendorType.CDN,
                        "cdn.cloudflare.net", Severity.HIGH,
                        "Aurum Bank -> www.aurum-bank-mock.in -> Cloudflare Edge -> Retail Banking Login Availability",
                        "DNS NS/CNAME and CF-Ray response header", 0.99),
                thirdParty(byDomain.get("legacy-pay.aurum-bank-mock.in"), "Razorpay SDK", VendorType.PAYMENT,
                        "checkout.razorpay.com/v1/checkout.js", Severity.CRITICAL,
                        "Aurum Bank -> legacy-pay.aurum-bank-mock.in -> Razorpay Checkout JS -> Customer Payment Flow",
                        "Script tag extracted from payment checkout page without SRI integrity hash", 0.95),
                thirdParty(byDomain.get("netbanking.aurum-bank-mock.in"), "Auth0 SSO", VendorType.SAAS,
                        "aurum-prod.auth0.com", Severity.HIGH,
                        "Aurum Bank -> netbanking.aurum-bank-mock.in -> Auth0 OIDC -> Customer Account Federation",
                        "OAuth2 redirect URI & JWKS discovery endpoint", 0.93),
                thirdParty(byDomain.get("www.aurum-bank-mock.in"), "Google Analytics 4", VendorType.ANALYTICS,
                        "www.googletagmanager.com/gtag/js", Severity.MEDIUM,
                        "Aurum Bank -> www.aurum-bank-mock.in -> GTM Script -> Session Telemetry Exposure",
                        "External <script src> observed on landing page", 0.97),
                thirdParty(byDomain.get("sandbox-openbanking.aurum-bank-mock.in"), "jQuery CDN", VendorType.OPEN_SOURCE,
                        "code.jquery.com/jquery-3.4.1.min.js", Severity.MEDIUM,
                        "Aurum Bank -> sandbox-openbanking.aurum-bank-mock.in -> code.jquery.com -> Client Browser Execution",
                        "External script include without Subresource Integrity (SRI)", 0.92),
                thirdParty(byDomain.get("promo-loans-2026.aurum-bank-mock.in"), "ThirdParty Campaign Pages", VendorType.SAAS,
                        "aurum-campaigns.thirdparty-pages.example", Severity.CRITICAL,
                        "Aurum Bank -> promo-loans-2026.aurum-bank-mock.in (shadow) -> External Campaign Host -> Loan Applicant PII",
                        "DNS CNAME pointing outside bank ASN and wildcard TLS SAN match", 0.87)
        );

        thirdPartyDependencyRepository.saveAll(
                deps.stream().filter(d -> d.getAssetId() != null).toList()
        );
        log.info("Seeded {} third-party supply-chain dependencies.", deps.size());
    }

    private ApiEndpoint api(Asset asset, String path, String method, ApiProtocol protocol, String version,
                            boolean authRequired, boolean documented, ApiExposure exposure,
                            String evidence, double confidence) {
        return ApiEndpoint.builder()
                .assetId(asset.getId())
                .domain(asset.getDomain())
                .path(path)
                .method(method)
                .protocol(protocol)
                .version(version)
                .authRequired(authRequired)
                .documented(documented)
                .exposure(exposure)
                .evidence(evidence)
                .confidence(confidence)
                .build();
    }

    private Technology tech(Asset asset, String product, String version, TechCategory category,
                            String evidence, double confidence) {
        return Technology.builder()
                .assetId(asset.getId())
                .domain(asset.getDomain())
                .product(product)
                .version(version)
                .category(category)
                .evidence(evidence)
                .confidence(confidence)
                .build();
    }

    private VulnerabilityFinding vuln(Asset asset, Technology tech, String cveId, String title,
                                      double cvss, double epss, boolean cisaKev, Severity severity,
                                      String evidence, double confidence) {
        return VulnerabilityFinding.builder()
                .assetId(asset != null ? asset.getId() : null)
                .domain(asset != null ? asset.getDomain() : "unknown")
                .technologyId(tech != null ? tech.getId() : null)
                .cveId(cveId)
                .title(title)
                .cvssScore(cvss)
                .epssScore(epss)
                .cisaKev(cisaKev)
                .severity(severity)
                .aiApplicable(false)
                .aiVerdict(AiVerdict.NEEDS_REVIEW)
                .evidence(evidence)
                .confidence(confidence)
                .humanApprovedForTicket(false)
                .build();
    }

    private ThirdPartyDependency thirdParty(Asset asset, String vendorName, VendorType vendorType,
                                            String hostOrPackage, Severity riskLevel, String attackPath,
                                            String evidence, double confidence) {
        String domain = asset != null ? asset.getDomain() : "unknown";
        String impact = aiJudgeService.summarizeSupplyChainImpact(vendorName, vendorType, domain, attackPath);
        return ThirdPartyDependency.builder()
                .assetId(asset != null ? asset.getId() : null)
                .domain(domain)
                .vendorName(vendorName)
                .vendorType(vendorType)
                .hostOrPackage(hostOrPackage)
                .attackPathSummary(attackPath)
                .businessImpact(impact)
                .riskLevel(riskLevel)
                .evidence(evidence)
                .confidence(confidence)
                .build();
    }
}
