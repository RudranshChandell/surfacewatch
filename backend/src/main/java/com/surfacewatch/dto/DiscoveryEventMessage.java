package com.surfacewatch.dto;

import com.surfacewatch.model.ScanEventType;

import java.time.Instant;

public record DiscoveryEventMessage(
        ScanEventType eventType,
        String domain,
        String summary,
        String payloadJson,
        Instant createdAt
) {
}
