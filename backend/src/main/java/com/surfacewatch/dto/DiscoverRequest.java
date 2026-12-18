package com.surfacewatch.dto;

import jakarta.validation.constraints.NotBlank;

public record DiscoverRequest(
        @NotBlank(message = "target is required")
        String target,
        String mode
) {
}
