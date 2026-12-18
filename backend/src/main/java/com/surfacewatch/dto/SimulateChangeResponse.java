package com.surfacewatch.dto;

import com.surfacewatch.model.Asset;

public record SimulateChangeResponse(
        boolean created,
        boolean eventPublished,
        String message,
        Asset asset
) {
}
