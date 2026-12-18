package com.surfacewatch.service;

import com.surfacewatch.model.*;
import com.surfacewatch.repository.AllowlistEntryRepository;
import com.surfacewatch.repository.AssetRepository;
import com.surfacewatch.repository.ScanEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Slf4j
@Component
@Order(1)
@Profile("!test")
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    public static final String MOCK_ROOT_DOMAIN = "aurum-bank-mock.in";

    private final AllowlistEntryRepository allowlistEntryRepository;
    private final AssetRepository assetRepository;
    private final ScanEventRepository scanEventRepository;

    @Override
    public void run(String... args) {
        seedAllowlist();
        seedAssets();
        seedInitialEvents();
    }

    private void seedAllowlist() {
        if (!allowlistEntryRepository.existsByTargetIgnoreCase(MOCK_ROOT_DOMAIN)) {
            allowlistEntryRepository.save(AllowlistEntry.builder()
                    .target(MOCK_ROOT_DOMAIN)
                    .scopeType(ScopeType.DOMAIN)
                    .owner("Aurum Small Finance Bank")
                    .addedBy("system-seeder")
                    .active(true)
                    .createdAt(Instant.now())
                    .build());
            log.info("Seeded allowlist entry for {}", MOCK_ROOT_DOMAIN);
        }
    }

    private void seedAssets() {
        if (assetRepository.count() > 0) {
            return;
        }

        Instant now = Instant.now();
        List<Asset> assets = List.of(
                Asset.builder()
                        .domain("www.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("104.21.48.12")
                        .asn("AS13335")
                        .cdnWaf("Cloudflare")
                        .tlsIssuer("DigiCert TLS RSA SHA256 2020 CA1")
                        .tlsExpiry(now.plus(185, ChronoUnit.DAYS))
                        .environment(EnvironmentType.PRODUCTION)
                        .attributedToOrg(true)
                        .attributionConfidence(0.99)
                        .attributionEvidence("{\"sources\":[\"WHOIS\",\"CMDB\",\"TLS_CN\"],\"note\":\"Primary retail banking website\"}")
                        .isShadowAsset(false)
                        .riskScore(22.5)
                        .firstSeenAt(now.minus(90, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build(),
                Asset.builder()
                        .domain("netbanking.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("23.52.14.88")
                        .asn("AS20940")
                        .cdnWaf("Akamai Kona WAF")
                        .tlsIssuer("DigiCert Global G2 TLS RSA SHA256 2020 CA1")
                        .tlsExpiry(now.plus(140, ChronoUnit.DAYS))
                        .environment(EnvironmentType.PRODUCTION)
                        .attributedToOrg(true)
                        .attributionConfidence(0.99)
                        .attributionEvidence("{\"sources\":[\"CMDB\",\"EV_CERT\",\"DNS_SOA\"],\"note\":\"Customer netbanking portal\"}")
                        .isShadowAsset(false)
                        .riskScore(48.0)
                        .firstSeenAt(now.minus(120, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build(),
                Asset.builder()
                        .domain("api.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("104.21.48.19")
                        .asn("AS13335")
                        .cdnWaf("Cloudflare")
                        .tlsIssuer("DigiCert TLS RSA SHA256 2020 CA1")
                        .tlsExpiry(now.plus(112, ChronoUnit.DAYS))
                        .environment(EnvironmentType.PRODUCTION)
                        .attributedToOrg(true)
                        .attributionConfidence(0.98)
                        .attributionEvidence("{\"sources\":[\"CMDB\",\"API_GATEWAY\",\"TLS_SAN\"],\"note\":\"Core mobile banking API gateway\"}")
                        .isShadowAsset(false)
                        .riskScore(56.5)
                        .firstSeenAt(now.minus(80, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build(),
                Asset.builder()
                        .domain("uat-api.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("13.232.118.44")
                        .asn("AS16509")
                        .cdnWaf("None (Direct)")
                        .tlsIssuer("Let's Encrypt R11")
                        .tlsExpiry(now.plus(44, ChronoUnit.DAYS))
                        .environment(EnvironmentType.UAT)
                        .attributedToOrg(true)
                        .attributionConfidence(0.94)
                        .attributionEvidence("{\"sources\":[\"CT_LOG\",\"DNS_A\"],\"note\":\"Internet-reachable UAT API endpoint without WAF\"}")
                        .isShadowAsset(false)
                        .riskScore(74.0)
                        .firstSeenAt(now.minus(45, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build(),
                Asset.builder()
                        .domain("dev-portal.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("3.109.76.210")
                        .asn("AS16509")
                        .cdnWaf("None (Direct)")
                        .tlsIssuer("Let's Encrypt R11")
                        .tlsExpiry(now.plus(58, ChronoUnit.DAYS))
                        .environment(EnvironmentType.DEV)
                        .attributedToOrg(true)
                        .attributionConfidence(0.92)
                        .attributionEvidence("{\"sources\":[\"CT_LOG\",\"HTTP_TITLE\"],\"note\":\"Developer documentation and test portal\"}")
                        .isShadowAsset(false)
                        .riskScore(68.5)
                        .firstSeenAt(now.minus(38, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build(),
                Asset.builder()
                        .domain("legacy-pay.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("103.84.22.17")
                        .asn("AS45271")
                        .cdnWaf("F5 BIG-IP")
                        .tlsIssuer("GlobalSign GCC R3 DV TLS CA 2020")
                        .tlsExpiry(now.plus(11, ChronoUnit.DAYS))
                        .environment(EnvironmentType.PRODUCTION)
                        .attributedToOrg(true)
                        .attributionConfidence(0.95)
                        .attributionEvidence("{\"sources\":[\"CMDB\",\"TLS_CN\",\"ASN_MATCH\"],\"note\":\"Legacy payment connector; TLS cert expires soon\"}")
                        .isShadowAsset(false)
                        .riskScore(82.0)
                        .firstSeenAt(now.minus(360, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build(),
                Asset.builder()
                        .domain("sandbox-openbanking.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("18.160.201.95")
                        .asn("AS16509")
                        .cdnWaf("AWS CloudFront")
                        .tlsIssuer("Amazon RSA 2048 M03")
                        .tlsExpiry(now.plus(210, ChronoUnit.DAYS))
                        .environment(EnvironmentType.SANDBOX)
                        .attributedToOrg(true)
                        .attributionConfidence(0.96)
                        .attributionEvidence("{\"sources\":[\"CMDB\",\"CLOUDFRONT_CERT\"],\"note\":\"Partner Open Banking sandbox environment\"}")
                        .isShadowAsset(false)
                        .riskScore(41.0)
                        .firstSeenAt(now.minus(60, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build(),
                Asset.builder()
                        .domain("promo-loans-2026.aurum-bank-mock.in")
                        .parentDomain(MOCK_ROOT_DOMAIN)
                        .ipAddress("172.64.155.83")
                        .asn("AS13335")
                        .cdnWaf("None (Direct)")
                        .tlsIssuer("Let's Encrypt R11")
                        .tlsExpiry(now.plus(67, ChronoUnit.DAYS))
                        .environment(EnvironmentType.UNKNOWN)
                        .attributedToOrg(true)
                        .attributionConfidence(0.87)
                        .attributionEvidence("{\"sources\":[\"CT_LOG\",\"TLS_SAN\",\"DNS_CNAME\"],\"tlsSan\":\"*.aurum-bank-mock.in\",\"cname\":\"aurum-campaigns.thirdparty-pages.example\",\"note\":\"Unregistered marketing microsite absent from CMDB; matched via wildcard TLS SAN and DNS CNAME pointing to external campaign host\"}")
                        .isShadowAsset(true)
                        .riskScore(89.5)
                        .firstSeenAt(now.minus(6, ChronoUnit.DAYS))
                        .lastSeenAt(now)
                        .build()
        );

        assetRepository.saveAll(assets);
        log.info("Seeded {} mock bank assets under {}", assets.size(), MOCK_ROOT_DOMAIN);
    }

    private void seedInitialEvents() {
        if (scanEventRepository.count() > 0) {
            return;
        }
        Instant now = Instant.now();
        scanEventRepository.saveAll(List.of(
                ScanEvent.builder()
                        .eventType(ScanEventType.SHADOW_ASSET_FLAGGED)
                        .domain("promo-loans-2026.aurum-bank-mock.in")
                        .summary("Shadow asset flagged outside CMDB via TLS SAN and DNS CNAME correlation")
                        .payloadJson("{\"confidence\":0.87,\"cname\":\"aurum-campaigns.thirdparty-pages.example\"}")
                        .createdAt(now.minus(2, ChronoUnit.HOURS))
                        .build(),
                ScanEvent.builder()
                        .eventType(ScanEventType.ASSET_DISCOVERED)
                        .domain(MOCK_ROOT_DOMAIN)
                        .summary("Initial passive baseline seeded with 8 assets for Aurum Small Finance Bank")
                        .payloadJson("{\"assetCount\":8,\"mode\":\"seed\"}")
                        .createdAt(now.minus(3, ChronoUnit.HOURS))
                        .build()
        ));
    }
}
