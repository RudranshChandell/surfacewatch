package com.surfacewatch.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.surfacewatch.dto.DiscoverRequest;
import com.surfacewatch.dto.DiscoverResponse;
import com.surfacewatch.dto.SimulateChangeResponse;
import com.surfacewatch.messaging.DiscoveryEventPublisher;
import com.surfacewatch.model.*;
import com.surfacewatch.repository.AssetRepository;
import com.surfacewatch.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.net.InetAddress;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class DiscoveryService {

    private static final String SIMULATED_DOMAIN = "new-upi-gateway.aurum-bank-mock.in";
    private static final int MAX_PASSIVE_RESULTS = 15;

    private final ScopeGuardService scopeGuardService;
    private final AssetRepository assetRepository;
    private final AuditLogRepository auditLogRepository;
    private final DiscoveryEventPublisher discoveryEventPublisher;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    public DiscoverResponse discover(DiscoverRequest request, String actor) {
        String mode = (request.mode() == null || request.mode().isBlank())
                ? "mock"
                : request.mode().trim().toLowerCase(Locale.ROOT);
        if (!mode.equals("mock") && !mode.equals("passive")) {
            throw new IllegalArgumentException("Unsupported mode '" + mode + "'. Supported modes: mock, passive.");
        }

        String resolvedActor = (actor == null || actor.isBlank()) ? "api-client" : actor;

        auditLogRepository.save(AuditLog.builder()
                .action(AuditAction.SCAN_REQUESTED)
                .target(request.target())
                .actor(resolvedActor)
                .details("Discovery requested with mode=" + mode)
                .timestamp(Instant.now())
                .build());

        // Mandatory allowlist guard BEFORE any discovery logic runs
        AllowlistEntry matchedEntry = scopeGuardService.assertAllowed(request.target(), resolvedActor);
        String normalizedTarget = scopeGuardService.normalizeTarget(request.target());

        if (mode.equals("mock")) {
            return runMockDiscovery(normalizedTarget, matchedEntry);
        }
        return runPassiveDiscovery(normalizedTarget, matchedEntry);
    }

    public SimulateChangeResponse simulateChange(String actor) {
        String resolvedActor = (actor == null || actor.isBlank()) ? "api-client" : actor;

        auditLogRepository.save(AuditLog.builder()
                .action(AuditAction.SCAN_REQUESTED)
                .target(SIMULATED_DOMAIN)
                .actor(resolvedActor)
                .details("Simulated change detection requested")
                .timestamp(Instant.now())
                .build());

        scopeGuardService.assertAllowed(SIMULATED_DOMAIN, resolvedActor);

        Instant now = Instant.now();
        Optional<Asset> existingOpt = assetRepository.findByDomainIgnoreCase(SIMULATED_DOMAIN);
        boolean created = existingOpt.isEmpty();

        Asset asset = existingOpt.orElseGet(() -> Asset.builder()
                .domain(SIMULATED_DOMAIN)
                .parentDomain(DataSeeder.MOCK_ROOT_DOMAIN)
                .firstSeenAt(now)
                .build());

        asset.setIpAddress("13.200.91.140");
        asset.setAsn("AS16509");
        asset.setCdnWaf("None (Direct)");
        asset.setTlsIssuer("Let's Encrypt R11");
        asset.setTlsExpiry(now.plus(89, ChronoUnit.DAYS));
        asset.setEnvironment(EnvironmentType.PRODUCTION);
        asset.setAttributedToOrg(true);
        asset.setAttributionConfidence(0.91);
        asset.setAttributionEvidence("{\"sources\":[\"CT_LOG\",\"DNS_A\",\"SIMULATED_DRIFT\"],\"note\":\"Newly appeared UPI gateway endpoint not yet registered in CMDB\"}");
        asset.setShadowAsset(true);
        asset.setRiskScore(91.0);
        asset.setLastSeenAt(now);

        Asset saved = assetRepository.save(asset);

        boolean eventPublished = discoveryEventPublisher.publish(
                ScanEventType.ASSET_DISCOVERED,
                saved.getDomain(),
                "New subdomain detected: " + saved.getDomain() + " (shadow UPI gateway, risk 91.0)",
                "{\"domain\":\"" + saved.getDomain() + "\",\"ip\":\"" + saved.getIpAddress() + "\",\"isShadowAsset\":true,\"riskScore\":91.0}"
        );

        if (created) {
            discoveryEventPublisher.publish(
                    ScanEventType.SHADOW_ASSET_FLAGGED,
                    saved.getDomain(),
                    "Shadow asset flagged: " + saved.getDomain() + " absent from approved CMDB inventory",
                    "{\"domain\":\"" + saved.getDomain() + "\",\"confidence\":0.91}"
            );
        }

        String msg = created
                ? "Simulated new subdomain '" + saved.getDomain() + "' and published ASSET_DISCOVERED event to Kafka."
                : "Refreshed simulated subdomain '" + saved.getDomain() + "' and re-emitted ASSET_DISCOVERED event to Kafka.";

        return new SimulateChangeResponse(created, eventPublished, msg, saved);
    }

    private DiscoverResponse runMockDiscovery(String normalizedTarget, AllowlistEntry entry) {
        Instant now = Instant.now();
        List<Asset> matching = assetRepository.findAllByOrderByRiskScoreDesc().stream()
                .filter(a -> a.getDomain().equalsIgnoreCase(normalizedTarget)
                        || a.getDomain().toLowerCase(Locale.ROOT).endsWith("." + normalizedTarget))
                .toList();

        List<Asset> processed = new ArrayList<>();
        if (!matching.isEmpty()) {
            for (Asset asset : matching) {
                asset.setLastSeenAt(now);
                Asset saved = assetRepository.save(asset);
                processed.add(saved);
                discoveryEventPublisher.publish(
                        ScanEventType.ASSET_UPDATED,
                        saved.getDomain(),
                        "Mock passive refresh confirmed " + saved.getDomain() + " (" + saved.getEnvironment() + ")",
                        "{\"domain\":\"" + saved.getDomain() + "\",\"mode\":\"mock\",\"riskScore\":" + saved.getRiskScore() + "}"
                );
                if (saved.isShadowAsset()) {
                    discoveryEventPublisher.publish(
                            ScanEventType.SHADOW_ASSET_FLAGGED,
                            saved.getDomain(),
                            "Shadow asset still active: " + saved.getDomain(),
                            "{\"domain\":\"" + saved.getDomain() + "\",\"confidence\":" + saved.getAttributionConfidence() + "}"
                    );
                }
            }
            return new DiscoverResponse(
                    normalizedTarget,
                    "mock",
                    processed.size(),
                    "Refreshed " + processed.size() + " mock asset(s) under allowlisted scope '" + entry.getTarget() + "'.",
                    processed
            );
        }

        Asset created = assetRepository.save(Asset.builder()
                .domain(normalizedTarget)
                .parentDomain(entry.getTarget())
                .ipAddress("104.21.48.99")
                .asn("AS13335")
                .cdnWaf("Cloudflare")
                .tlsIssuer("Let's Encrypt R11")
                .tlsExpiry(now.plus(75, ChronoUnit.DAYS))
                .environment(EnvironmentType.UNKNOWN)
                .attributedToOrg(true)
                .attributionConfidence(0.85)
                .attributionEvidence("{\"sources\":[\"MOCK_DISCOVERY\",\"SCOPE_MATCH\"],\"note\":\"Discovered in mock mode under allowlisted scope\"}")
                .isShadowAsset(false)
                .riskScore(35.0)
                .firstSeenAt(now)
                .lastSeenAt(now)
                .build());

        discoveryEventPublisher.publish(
                ScanEventType.ASSET_DISCOVERED,
                created.getDomain(),
                "Discovered new mock asset " + created.getDomain(),
                "{\"domain\":\"" + created.getDomain() + "\",\"mode\":\"mock\"}"
        );

        return new DiscoverResponse(
                normalizedTarget,
                "mock",
                1,
                "Discovered 1 new mock asset for allowlisted target '" + normalizedTarget + "'.",
                List.of(created)
        );
    }

    private DiscoverResponse runPassiveDiscovery(String normalizedTarget, AllowlistEntry entry) {
        Set<String> discoveredDomains = new LinkedHashSet<>();
        List<String> notes = new ArrayList<>();

        // 1. Safe passive DNS resolution
        String resolvedIp = null;
        try {
            InetAddress address = InetAddress.getByName(normalizedTarget);
            resolvedIp = address.getHostAddress();
            discoveredDomains.add(normalizedTarget);
            notes.add("DNS resolved " + normalizedTarget + " -> " + resolvedIp);
        } catch (Exception ex) {
            notes.add("DNS lookup unavailable/unresolved for " + normalizedTarget + " (" + ex.getClass().getSimpleName() + ")");
        }

        // 2. Safe passive Certificate Transparency (crt.sh) lookup with short timeout
        try {
            String encodedQuery = URLEncoder.encode("%." + normalizedTarget, StandardCharsets.UTF_8);
            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create("https://crt.sh/?q=" + encodedQuery + "&output=json"))
                    .timeout(Duration.ofSeconds(4))
                    .header("User-Agent", "SurfaceWatch-Passive-EASM/0.1")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200 && response.body() != null && response.body().trim().startsWith("[")) {
                JsonNode array = objectMapper.readTree(response.body());
                for (JsonNode node : array) {
                    if (discoveredDomains.size() >= MAX_PASSIVE_RESULTS) {
                        break;
                    }
                    String nameValue = node.path("name_value").asText("");
                    for (String candidate : nameValue.split("\\R")) {
                        String cleaned = candidate.trim().toLowerCase(Locale.ROOT);
                        if (cleaned.startsWith("*.")) {
                            cleaned = cleaned.substring(2);
                        }
                        if (!cleaned.isBlank()
                                && (cleaned.equals(normalizedTarget) || cleaned.endsWith("." + normalizedTarget))) {
                            discoveredDomains.add(cleaned);
                        }
                        if (discoveredDomains.size() >= MAX_PASSIVE_RESULTS) {
                            break;
                        }
                    }
                }
                notes.add("crt.sh CT query succeeded (" + discoveredDomains.size() + " candidate hostname(s))");
            } else {
                notes.add("crt.sh returned HTTP " + response.statusCode() + "; graceful fallback applied");
            }
        } catch (Exception ex) {
            log.info("Passive crt.sh lookup fell back for {}: {}", normalizedTarget, ex.getMessage());
            notes.add("crt.sh unreachable or timed out; graceful fallback applied");
        }

        Instant now = Instant.now();
        List<Asset> processed = new ArrayList<>();
        for (String domain : discoveredDomains) {
            Optional<Asset> existingOpt = assetRepository.findByDomainIgnoreCase(domain);
            boolean isNew = existingOpt.isEmpty();

            Asset asset = existingOpt.orElseGet(() -> Asset.builder()
                    .domain(domain)
                    .parentDomain(entry.getTarget())
                    .environment(EnvironmentType.UNKNOWN)
                    .attributedToOrg(true)
                    .attributionConfidence(0.75)
                    .attributionEvidence("{\"sources\":[\"PASSIVE_DNS\",\"CRT_SH\"],\"note\":\"Observed via passive public records\"}")
                    .isShadowAsset(false)
                    .riskScore(40.0)
                    .firstSeenAt(now)
                    .build());

            if (domain.equals(normalizedTarget) && resolvedIp != null) {
                asset.setIpAddress(resolvedIp);
            }
            asset.setLastSeenAt(now);
            Asset saved = assetRepository.save(asset);
            processed.add(saved);

            ScanEventType eventType = isNew ? ScanEventType.ASSET_DISCOVERED : ScanEventType.ASSET_UPDATED;
            discoveryEventPublisher.publish(
                    eventType,
                    saved.getDomain(),
                    "Passive lookup (" + (isNew ? "new" : "refreshed") + "): " + saved.getDomain(),
                    "{\"domain\":\"" + saved.getDomain() + "\",\"mode\":\"passive\"}"
            );
        }

        if (processed.isEmpty()) {
            notes.add("No external records resolved in passive mode.");
        }

        return new DiscoverResponse(
                normalizedTarget,
                "passive",
                processed.size(),
                String.join("; ", notes),
                processed
        );
    }
}
