package com.surfacewatch.service;

import com.surfacewatch.exception.OutOfScopeException;
import com.surfacewatch.messaging.DiscoveryEventPublisher;
import com.surfacewatch.model.AllowlistEntry;
import com.surfacewatch.model.AuditAction;
import com.surfacewatch.model.AuditLog;
import com.surfacewatch.model.ScanEventType;
import com.surfacewatch.model.ScopeType;
import com.surfacewatch.repository.AllowlistEntryRepository;
import com.surfacewatch.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class ScopeGuardService {

    private final AllowlistEntryRepository allowlistEntryRepository;
    private final AuditLogRepository auditLogRepository;
    private final DiscoveryEventPublisher discoveryEventPublisher;

    public AllowlistEntry assertAllowed(String rawTarget) {
        return assertAllowed(rawTarget, "system");
    }

    public AllowlistEntry assertAllowed(String rawTarget, String actor) {
        String normalized = normalizeTarget(rawTarget);
        String resolvedActor = (actor == null || actor.isBlank()) ? "system" : actor;

        List<AllowlistEntry> activeEntries = allowlistEntryRepository.findByActiveTrue();
        for (AllowlistEntry entry : activeEntries) {
            if (matches(normalized, entry)) {
                auditLogRepository.save(AuditLog.builder()
                        .action(AuditAction.TARGET_ALLOWED)
                        .target(normalized)
                        .actor(resolvedActor)
                        .details("Matched active allowlist entry '" + entry.getTarget()
                                + "' (" + entry.getScopeType() + ", owner=" + entry.getOwner() + ")")
                        .timestamp(Instant.now())
                        .build());
                return entry;
            }
        }

        String message = "SurfaceWatch is passive and authorised-only. Target '"
                + normalized + "' is not on the active scope allowlist.";

        auditLogRepository.save(AuditLog.builder()
                .action(AuditAction.TARGET_BLOCKED)
                .target(normalized)
                .actor(resolvedActor)
                .details(message)
                .timestamp(Instant.now())
                .build());

        discoveryEventPublisher.publish(
                ScanEventType.TARGET_BLOCKED,
                normalized,
                "Blocked out-of-scope target: " + normalized,
                "{\"target\":\"" + escapeJson(normalized) + "\",\"actor\":\"" + escapeJson(resolvedActor) + "\"}"
        );

        throw new OutOfScopeException(normalized, message);
    }

    public String normalizeTarget(String rawTarget) {
        if (rawTarget == null || rawTarget.isBlank()) {
            throw new IllegalArgumentException("Target cannot be blank.");
        }

        String candidate = rawTarget.trim().toLowerCase(Locale.ROOT);
        if (candidate.contains("://")) {
            try {
                URI uri = URI.create(candidate);
                if (uri.getHost() != null && !uri.getHost().isBlank()) {
                    candidate = uri.getHost().toLowerCase(Locale.ROOT);
                }
            } catch (IllegalArgumentException ignored) {
                // Fall back to string stripping below
            }
        }

        int slashIndex = candidate.indexOf('/');
        if (slashIndex > -1) {
            candidate = candidate.substring(0, slashIndex);
        }

        int queryIndex = candidate.indexOf('?');
        if (queryIndex > -1) {
            candidate = candidate.substring(0, queryIndex);
        }

        int colonIndex = candidate.indexOf(':');
        if (colonIndex > -1 && candidate.indexOf(':', colonIndex + 1) == -1) {
            candidate = candidate.substring(0, colonIndex);
        }

        while (candidate.endsWith(".")) {
            candidate = candidate.substring(0, candidate.length() - 1);
        }

        if (candidate.isBlank()) {
            throw new IllegalArgumentException("Target could not be normalized to a valid host or IP.");
        }

        return candidate;
    }

    private boolean matches(String normalizedTarget, AllowlistEntry entry) {
        if (entry == null || !entry.isActive() || entry.getTarget() == null) {
            return false;
        }
        String allowed = entry.getTarget().trim().toLowerCase(Locale.ROOT);
        while (allowed.endsWith(".")) {
            allowed = allowed.substring(0, allowed.length() - 1);
        }

        ScopeType scopeType = entry.getScopeType();
        if (scopeType == ScopeType.DOMAIN || scopeType == ScopeType.SUBDOMAIN) {
            return normalizedTarget.equals(allowed) || normalizedTarget.endsWith("." + allowed);
        }

        if (scopeType == ScopeType.CIDR) {
            if (allowed.contains("/")) {
                return matchesIpv4Cidr(normalizedTarget, allowed);
            }
            return normalizedTarget.equals(allowed);
        }

        return normalizedTarget.equals(allowed);
    }

    private boolean matchesIpv4Cidr(String ipCandidate, String cidr) {
        try {
            String[] parts = cidr.split("/", 2);
            if (parts.length != 2) {
                return false;
            }
            int prefixLength = Integer.parseInt(parts[1]);
            if (prefixLength < 0 || prefixLength > 32) {
                return false;
            }
            if (!isLiteralIpv4(ipCandidate) || !isLiteralIpv4(parts[0])) {
                return false;
            }

            byte[] targetBytes = InetAddress.getByName(ipCandidate).getAddress();
            byte[] networkBytes = InetAddress.getByName(parts[0]).getAddress();
            if (!(targetBytes.length == 4 && networkBytes.length == 4)) {
                return false;
            }

            int targetInt = bytesToInt(targetBytes);
            int networkInt = bytesToInt(networkBytes);
            int mask = prefixLength == 0 ? 0 : (-1 << (32 - prefixLength));
            return (targetInt & mask) == (networkInt & mask);
        } catch (Exception ex) {
            return false;
        }
    }

    private boolean isLiteralIpv4(String value) {
        String[] octets = value.split("\\.");
        if (octets.length != 4) {
            return false;
        }
        try {
            for (String octet : octets) {
                int parsed = Integer.parseInt(octet);
                if (parsed < 0 || parsed > 255) {
                    return false;
                }
            }
            return InetAddress.getByName(value) instanceof Inet4Address;
        } catch (Exception ex) {
            return false;
        }
    }

    private int bytesToInt(byte[] bytes) {
        return ((bytes[0] & 0xFF) << 24)
                | ((bytes[1] & 0xFF) << 16)
                | ((bytes[2] & 0xFF) << 8)
                | (bytes[3] & 0xFF);
    }

    private String escapeJson(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
