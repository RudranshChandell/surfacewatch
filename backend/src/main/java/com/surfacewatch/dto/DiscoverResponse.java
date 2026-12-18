package com.surfacewatch.dto;

import com.surfacewatch.model.Asset;

import java.util.List;

public record DiscoverResponse(
        String target,
        String mode,
        int assetsProcessed,
        String note,
        List<Asset> assets
) {
}
